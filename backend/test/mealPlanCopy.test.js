const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const MealPlan = require('../models/MealPlan');
const { copyMealPlanWeek } = require('../controllers/mealPlanController');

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

function createQuery(result) {
    return {
        session() {
            return this;
        },
        sort() {
            return this;
        },
        select() {
            return this;
        },
        then(resolve, reject) {
            return Promise.resolve(result).then(resolve, reject);
        }
    };
}

function mockMealPlanOperations(sourceEntries, targetEntries) {
    const originals = {
        find: MealPlan.find,
        deleteMany: MealPlan.deleteMany,
        insertMany: MealPlan.insertMany,
        populate: MealPlan.populate,
        startSession: mongoose.startSession
    };
    const queries = [sourceEntries, targetEntries];
    let deletedFilter;
    let insertedEntries;

    MealPlan.find = () => createQuery(queries.shift() ?? []);
    MealPlan.deleteMany = (filter) => ({
        session() {
            deletedFilter = filter;
            return Promise.resolve();
        }
    });
    MealPlan.insertMany = async (entries) => {
        insertedEntries = entries;
        return entries.map((entry, index) => ({
            ...entry,
            _id: `copied-${index}`
        }));
    };
    MealPlan.populate = async (entries) => entries;
    mongoose.startSession = async () => ({
        withTransaction: async (callback) => callback(),
        endSession: async () => {}
    });

    return {
        get deletedFilter() {
            return deletedFilter;
        },
        get insertedEntries() {
            return insertedEntries;
        },
        restore() {
            MealPlan.find = originals.find;
            MealPlan.deleteMany = originals.deleteMany;
            MealPlan.insertMany = originals.insertMany;
            MealPlan.populate = originals.populate;
            mongoose.startSession = originals.startSession;
        }
    };
}

function createRequest(overrides = {}) {
    return {
        userId: 'user-id',
        body: {
            sourceWeekStart: '2026-12-21',
            targetWeekStart: '2026-12-28',
            ...overrides
        }
    };
}

test('copies source entries to matching weekdays in the target week', async () => {
    const mocks = mockMealPlanOperations([
        {
            date: '2026-12-21',
            mealSlot: 'breakfast',
            recipe: 'recipe-1',
            servings: 2
        },
        {
            date: '2026-12-23',
            mealSlot: 'dinner',
            recipe: 'recipe-2',
            servings: 4
        }
    ], []);
    const response = createResponse();

    try {
        await copyMealPlanWeek(createRequest(), response);
    } finally {
        mocks.restore();
    }

    assert.equal(response.statusCode, 201);
    assert.deepEqual(mocks.insertedEntries, [
        {
            user: 'user-id',
            date: '2026-12-28',
            mealSlot: 'breakfast',
            recipe: 'recipe-1',
            servings: 2
        },
        {
            user: 'user-id',
            date: '2026-12-30',
            mealSlot: 'dinner',
            recipe: 'recipe-2',
            servings: 4
        }
    ]);
    assert.equal(response.body.length, 2);
});

test('does not overwrite a non-empty target week without confirmation', async () => {
    const mocks = mockMealPlanOperations(
        [{ date: '2026-12-21', mealSlot: 'lunch', recipe: 'recipe-1', servings: 1 }],
        [{ _id: 'existing-entry' }]
    );
    const response = createResponse();

    try {
        await copyMealPlanWeek(createRequest(), response);
    } finally {
        mocks.restore();
    }

    assert.equal(response.statusCode, 409);
    assert.equal(response.body.code, 'TARGET_WEEK_NOT_EMPTY');
    assert.equal(mocks.deletedFilter, undefined);
    assert.equal(mocks.insertedEntries, undefined);
});

test('replaces target entries when overwrite is explicitly confirmed', async () => {
    const mocks = mockMealPlanOperations(
        [{ date: '2026-12-21', mealSlot: 'lunch', recipe: 'recipe-1', servings: 1 }],
        [{ _id: 'existing-entry' }]
    );
    const response = createResponse();

    try {
        await copyMealPlanWeek(createRequest({ overwrite: true }), response);
    } finally {
        mocks.restore();
    }

    assert.equal(response.statusCode, 201);
    assert.deepEqual(mocks.deletedFilter, {
        user: 'user-id',
        date: { $gte: '2026-12-28', $lte: '2027-01-03' }
    });
    assert.equal(mocks.insertedEntries.length, 1);
});

test('rejects invalid week starts without querying meal plans', async () => {
    const mocks = mockMealPlanOperations([], []);
    const response = createResponse();

    try {
        await copyMealPlanWeek(createRequest({ targetWeekStart: '2026-12-29' }), response);
    } finally {
        mocks.restore();
    }

    assert.equal(response.statusCode, 400);
    assert.equal(mocks.insertedEntries, undefined);
});

test('does not overwrite the target when the source week is empty', async () => {
    const mocks = mockMealPlanOperations([], [{ _id: 'existing-entry' }]);
    const response = createResponse();

    try {
        await copyMealPlanWeek(createRequest({ overwrite: true }), response);
    } finally {
        mocks.restore();
    }

    assert.equal(response.statusCode, 404);
    assert.equal(mocks.deletedFilter, undefined);
    assert.equal(mocks.insertedEntries, undefined);
});
