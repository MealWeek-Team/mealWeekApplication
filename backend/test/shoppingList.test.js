const test = require('node:test');
const assert = require('node:assert/strict');
const { buildShoppingList } = require('../utils/shoppingList');

test('scales quantities by planned servings and aggregates matching ingredients', () => {
    const list = buildShoppingList([
        {
            servings: 3,
            recipe: {
                servings: 2,
                ingredients: [
                    {
                        ingredient: { _id: 'flour', name: 'Flour', unit: 'g' },
                        quantity: 100
                    },
                    {
                        ingredient: { _id: 'milk', name: 'Milk', unit: 'ml' },
                        quantity: 200
                    }
                ]
            }
        },
        {
            servings: 2,
            recipe: {
                servings: 4,
                ingredients: [
                    {
                        ingredient: { _id: 'flour', name: 'Flour', unit: 'g' },
                        quantity: 200
                    }
                ]
            }
        }
    ]);

    assert.deepEqual(list, [
        { ingredientId: 'flour', name: 'Flour', unit: 'g', quantity: 250 },
        { ingredientId: 'milk', name: 'Milk', unit: 'ml', quantity: 300 }
    ]);
});

test('does not combine different ingredients or incompatible units', () => {
    const list = buildShoppingList([
        {
            servings: 1,
            recipe: {
                servings: 1,
                ingredients: [
                    { ingredient: { _id: 'onion', name: 'Onion', unit: 'pcs' }, quantity: 1 },
                    { ingredient: { _id: 'onion', name: 'Onion', unit: 'g' }, quantity: 100 },
                    { ingredient: { _id: 'garlic', name: 'Garlic', unit: 'pcs' }, quantity: 1 }
                ]
            }
        }
    ]);

    assert.equal(list.length, 3);
});

test('rejects invalid populated recipe and servings data', () => {
    assert.throws(
        () => buildShoppingList([{ servings: 0, recipe: { servings: 1, ingredients: [] } }]),
        /invalid recipe or servings data/,
    );
});
