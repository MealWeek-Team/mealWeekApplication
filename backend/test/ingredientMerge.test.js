const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { mergeRecipeIngredientReferences } = require('../utils/ingredientMerge');

test('merge replaces source references and combines matching recipe quantities', () => {
    const otherId = new mongoose.Types.ObjectId();
    const sourceId = new mongoose.Types.ObjectId();
    const targetId = new mongoose.Types.ObjectId();
    const result = mergeRecipeIngredientReferences(
        [
            { ingredient: otherId, quantity: 3 },
            { ingredient: sourceId, quantity: 2 },
            { ingredient: targetId, quantity: 5 },
            { ingredient: sourceId, quantity: 1 }
        ],
        sourceId,
        targetId
    );

    assert.equal(result.length, 2);
    assert.equal(result[0].ingredient.toString(), otherId.toString());
    assert.equal(result[0].quantity, 3);
    assert.equal(result[1].ingredient.toString(), targetId.toString());
    assert.equal(result[1].quantity, 8);
});

test('merge leaves recipes without either ingredient unchanged', () => {
    const ingredientId = new mongoose.Types.ObjectId();
    const sourceId = new mongoose.Types.ObjectId();
    const targetId = new mongoose.Types.ObjectId();
    const ingredients = [{ ingredient: ingredientId, quantity: 3 }];

    assert.equal(
        mergeRecipeIngredientReferences(ingredients, sourceId, targetId),
        ingredients
    );
});
