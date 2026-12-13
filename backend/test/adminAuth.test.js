const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const User = require('../models/User');
const Ingredient = require('../models/Ingredient');
const { createIngredient } = require('../controllers/ingredientController');

function createResponse() {
    return {
        statusCode: null,
        body: null,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        }
    };
}

test('ingredient management auth rejects requests without a bearer token', () => {
    const response = createResponse();
    let nextCalled = false;

    requireAuth({ headers: {} }, response, () => {
        nextCalled = true;
    });

    assert.equal(response.statusCode, 401);
    assert.equal(nextCalled, false);
});

test('ingredient management auth accepts a valid local-login JWT', () => {
    const previousSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'test-jwt-secret';
    const token = jwt.sign({ userId: 'local-admin-id' }, process.env.JWT_SECRET);
    const request = { headers: { authorization: `Bearer ${token}` } };
    let nextCalled = false;

    try {
        requireAuth(request, createResponse(), () => {
            nextCalled = true;
        });
    } finally {
        if (previousSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = previousSecret;
        }
    }

    assert.equal(request.userId, 'local-admin-id');
    assert.equal(nextCalled, true);
});

test('ingredient management auth rejects non-admin users', async () => {
    const originalFindById = User.findById;
    User.findById = async () => ({ role: 'user' });
    const response = createResponse();
    let nextCalled = false;

    try {
        await requireAdmin({ userId: 'user-id' }, response, () => {
            nextCalled = true;
        });
    } finally {
        User.findById = originalFindById;
    }

    assert.equal(response.statusCode, 403);
    assert.equal(nextCalled, false);
});

test('ingredient creation persists the trimmed ingredient fields', async () => {
    const originalCreate = Ingredient.create;
    let savedIngredient;
    Ingredient.create = async (input) => {
        savedIngredient = input;
        return input;
    };
    const response = createResponse();

    try {
        await createIngredient({
            body: { name: '  Tomato ', unit: ' pcs ', category: ' Vegetables ' }
        }, response);
    } finally {
        Ingredient.create = originalCreate;
    }

    assert.equal(response.statusCode, 201);
    assert.deepEqual(savedIngredient, {
        name: 'Tomato',
        unit: 'pcs',
        category: 'Vegetables'
    });
});
