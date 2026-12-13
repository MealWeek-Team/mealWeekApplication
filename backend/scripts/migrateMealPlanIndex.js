require('dotenv').config();
const mongoose = require('mongoose');
const MealPlan = require('../models/MealPlan');
const Recipe = require('../models/Recipe');

async function migrate() {
    if (!process.env.DB_URL) {
        throw new Error('DB_URL is required');
    }

    await mongoose.connect(process.env.DB_URL);

    const collections = await mongoose.connection.db
        .listCollections({ name: MealPlan.collection.collectionName }, { nameOnly: true })
        .toArray();
    if (collections.length === 0) {
        await MealPlan.createCollection();
    }

    const indexes = await MealPlan.collection.indexes();
    const obsoleteIndexes = indexes.filter(({ key, unique }) =>
        unique &&
        key.user === 1 &&
        key.date === 1 &&
        key.mealSlot === 1 &&
        (
            Object.keys(key).length === 3 ||
            (
                key.recipe === 1 &&
                Object.keys(key).length === 4
            )
        )
    );

    for (const index of obsoleteIndexes) {
        await MealPlan.collection.dropIndex(index.name);
    }

    await MealPlan.updateMany(
        { servings: { $exists: false } },
        { $set: { servings: 1 } }
    );
    await Recipe.updateMany(
        { servings: { $exists: false } },
        { $set: { servings: 1 } }
    );
    await MealPlan.collection.createIndex({ user: 1, date: 1, mealSlot: 1 });
}

migrate()
    .then(() => {
        console.log('Meal plan index and servings migration completed');
    })
    .catch((error) => {
        console.error('Meal plan migration failed:', error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.disconnect();
    });
