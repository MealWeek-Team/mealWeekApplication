const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const authRoutes = require('../routes/auth');

const envKeys = ['JWT_SECRET', 'GOOGLE_CLIENT_ID'];

let server;
let baseUrl;
let originalMethods;
let originalVerifyIdToken;
let previousEnv;
let createdUsers;

function createUser(data) {
    return {
        ...data,
        _id: 'user-id',
        role: 'user',
        save: async function save() {},
        toPublicJSON() {
            return {
                id: this._id,
                name: this.name,
                email: this.email,
                role: this.role
            };
        }
    };
}

function request(path, body) {
    const payload = JSON.stringify(body);
    return new Promise((resolve, reject) => {
        const req = http.request(`${baseUrl}${path}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(payload)
            }
        }, (res) => {
            let responseBody = '';
            res.setEncoding('utf8');
            res.on('data', (chunk) => { responseBody += chunk; });
            res.on('end', () => {
                resolve({
                    status: res.statusCode,
                    body: JSON.parse(responseBody)
                });
            });
        });
        req.on('error', reject);
        req.end(payload);
    });
}

test.beforeEach(async () => {
    previousEnv = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));
    process.env.JWT_SECRET = 'auth-registration-test-secret';
    process.env.GOOGLE_CLIENT_ID = 'mealweek-test-client';

    originalMethods = {
        findOne: User.findOne,
        create: User.create
    };
    createdUsers = [];
    User.findOne = async () => null;
    User.create = async (data) => {
        const user = createUser(data);
        createdUsers.push(user);
        return user;
    };

    originalVerifyIdToken = OAuth2Client.prototype.verifyIdToken;

    const app = express();
    app.use(express.json());
    app.use('/api/auth', authRoutes);
    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.afterEach(async () => {
    await new Promise((resolve) => server.close(resolve));
    User.findOne = originalMethods.findOne;
    User.create = originalMethods.create;
    OAuth2Client.prototype.verifyIdToken = originalVerifyIdToken;

    for (const key of envKeys) {
        if (previousEnv[key] === undefined) delete process.env[key];
        else process.env[key] = previousEnv[key];
    }
});

test('registers a local account and returns an application JWT', async () => {
    const response = await request('/api/auth/register', {
        name: '  Alex  ',
        email: '  Alex@example.test ',
        password: 'password-123'
    });

    assert.equal(response.status, 201);
    assert.ok(response.body.token);
    assert.deepEqual(response.body.user, {
        id: 'user-id',
        name: 'Alex',
        email: 'alex@example.test',
        role: 'user'
    });
    assert.equal(createdUsers.length, 1);
    assert.equal(createdUsers[0].authProvider, 'local');
    assert.notEqual(createdUsers[0].passwordHash, 'password-123');
    assert.equal(jwt.verify(response.body.token, process.env.JWT_SECRET).userId, 'user-id');
});

test('rejects invalid registration details without creating an account', async () => {
    const invalidEmail = await request('/api/auth/register', {
        name: 'Alex',
        email: 'not-an-email',
        password: 'password-123'
    });
    const shortPassword = await request('/api/auth/register', {
        name: 'Alex',
        email: 'alex@example.test',
        password: 'short'
    });

    assert.equal(invalidEmail.status, 400);
    assert.equal(shortPassword.status, 400);
    assert.equal(createdUsers.length, 0);
});

test('rejects duplicate email addresses', async () => {
    User.findOne = async () => createUser({ email: 'alex@example.test' });

    const response = await request('/api/auth/register', {
        name: 'Alex',
        email: 'Alex@example.test',
        password: 'password-123'
    });

    assert.equal(response.status, 409);
    assert.equal(createdUsers.length, 0);
});

test('allows password sign-in immediately for a local account', async () => {
    const passwordHash = await bcrypt.hash('password-123', 4);
    User.findOne = async () => createUser({
        email: 'alex@example.test',
        passwordHash,
        authProvider: 'local'
    });

    const response = await request('/api/auth/login', {
        email: 'alex@example.test',
        password: 'password-123'
    });

    assert.equal(response.status, 200);
    assert.ok(response.body.token);
    assert.equal(response.body.user.email, 'alex@example.test');
});

test('creates Google users and issues the application JWT', async () => {
    OAuth2Client.prototype.verifyIdToken = async () => ({
        getPayload: () => ({
            email: 'alex@example.test',
            email_verified: true,
            name: 'Alex',
            sub: 'google-subject'
        })
    });

    const response = await request('/api/auth/google', { credential: 'google-credential' });

    assert.equal(response.status, 200);
    assert.ok(response.body.token);
    assert.equal(createdUsers[0].authProvider, 'google');
    assert.equal(createdUsers[0].googleId, 'google-subject');
});

test('rejects a Google identity that does not match the linked account', async () => {
    OAuth2Client.prototype.verifyIdToken = async () => ({
        getPayload: () => ({
            email: 'alex@example.test',
            email_verified: true,
            sub: 'unexpected-google-subject'
        })
    });
    User.findOne = async () => createUser({
        email: 'alex@example.test',
        googleId: 'linked-google-subject',
        authProvider: 'google'
    });

    const response = await request('/api/auth/google', { credential: 'google-credential' });

    assert.equal(response.status, 401);
    assert.equal(response.body.token, undefined);
});
