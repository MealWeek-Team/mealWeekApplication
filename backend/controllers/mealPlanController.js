
const mongoose = require('mongoose');
const MealPlan = require('../models/MealPlan');
const Recipe = require('../models/Recipe');

// Validate YYYY-MM-DD and ensure it is a real calendar date
function isValidDate(date) {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return false;
    }

    const parsedDate = new Date(`${date}T00:00:00.000Z`);

    return !Number.isNaN(parsedDate.getTime()) &&
        parsedDate.toISOString().slice(0, 10) === date;
}

function isValidServings(servings) {
    return Number.isInteger(servings) && servings > 0;
}

function isMonday(date) {
    return new Date(`${date}T00:00:00.000Z`).getUTCDay() === 1;
}

function addDays(date, days) {
    const result = new Date(`${date}T00:00:00.000Z`);
    result.setUTCDate(result.getUTCDate() + days);
    return result.toISOString().slice(0, 10);
}

function getWeekEndDate(weekStart) {
    return addDays(weekStart, 6);
}

// GET /api/meal-plans
async function getMealPlans(req, res) {
    try {
        const filter = { user: req.userId };

        if (req.query.date) {
            if (!isValidDate(req.query.date)) {
                return res.status(400).json({
                    message: 'Invalid date format. Use YYYY-MM-DD'
                });
            }

            filter.date = req.query.date;
        }

        if (req.query.from || req.query.to) {
            const dateFilter = {};

            if (req.query.from) {
                if (!isValidDate(req.query.from)) {
                    return res.status(400).json({
                        message: 'Invalid start date. Use YYYY-MM-DD'
                    });
                }

                dateFilter.$gte = req.query.from;
            }

            if (req.query.to) {
                if (!isValidDate(req.query.to)) {
                    return res.status(400).json({
                        message: 'Invalid end date. Use YYYY-MM-DD'
                    });
                }

                dateFilter.$lte = req.query.to;
            }

            filter.date = dateFilter;
        }

        const mealPlans = await MealPlan.find(filter)
            .populate('recipe', 'name servings')
            .sort({ date: 1, mealSlot: 1 });

        return res.status(200).json(mealPlans);
    } catch (error) {
        console.error('Get meal plans error:', error);

        return res.status(500).json({
            message: 'Failed to retrieve meal plans'
        });
    }
}

// POST /api/meal-plans/copy-week
async function copyMealPlanWeek(req, res) {
    const {
        sourceWeekStart,
        targetWeekStart,
        overwrite = false
    } = req.body ?? {};

    if (!isValidDate(sourceWeekStart) || !isValidDate(targetWeekStart)) {
        return res.status(400).json({
            message: 'Source and target week starts must be valid YYYY-MM-DD dates'
        });
    }

    if (!isMonday(sourceWeekStart) || !isMonday(targetWeekStart)) {
        return res.status(400).json({
            message: 'Source and target weeks must start on a Monday'
        });
    }

    if (sourceWeekStart === targetWeekStart) {
        return res.status(400).json({
            message: 'Source and target weeks must be different'
        });
    }

    if (typeof overwrite !== 'boolean') {
        return res.status(400).json({
            message: 'Overwrite confirmation must be a boolean'
        });
    }

    let session;
    let outcome;

    try {
        session = await mongoose.startSession();
        await session.withTransaction(async () => {
            const sourceEntries = await MealPlan.find({
                user: req.userId,
                date: {
                    $gte: sourceWeekStart,
                    $lte: getWeekEndDate(sourceWeekStart)
                }
            })
                .session(session)
                .sort({ date: 1, mealSlot: 1 });

            if (sourceEntries.length === 0) {
                outcome = { type: 'empty-source' };
                return;
            }

            const targetFilter = {
                user: req.userId,
                date: {
                    $gte: targetWeekStart,
                    $lte: getWeekEndDate(targetWeekStart)
                }
            };
            const targetEntries = await MealPlan.find(targetFilter)
                .select('_id')
                .session(session);

            if (targetEntries.length > 0 && !overwrite) {
                outcome = { type: 'target-not-empty' };
                return;
            }

            if (targetEntries.length > 0) {
                await MealPlan.deleteMany(targetFilter).session(session);
            }

            const entriesToCopy = sourceEntries.map((entry) => {
                const recipeId = entry.recipe && entry.recipe._id
                    ? entry.recipe._id
                    : entry.recipe;
                const dayOffset = Math.round(
                    (Date.parse(`${entry.date}T00:00:00.000Z`) -
                        Date.parse(`${sourceWeekStart}T00:00:00.000Z`)) /
                    86400000
                );

                return {
                    user: req.userId,
                    date: addDays(targetWeekStart, dayOffset),
                    mealSlot: entry.mealSlot,
                    recipe: recipeId,
                    servings: entry.servings
                };
            });

            const copiedEntries = await MealPlan.insertMany(entriesToCopy, {
                session
            });
            await MealPlan.populate(copiedEntries, {
                path: 'recipe',
                select: 'name servings',
                options: { session }
            });
            outcome = { type: 'copied', entries: copiedEntries };
        });
    } catch (error) {
        if (error.name === 'ValidationError' || error.name === 'CastError') {
            return res.status(400).json({
                message: error.message
            });
        }

        console.error('Copy meal plan week error:', error);

        return res.status(500).json({
            message: 'Failed to copy the weekly meal plan'
        });
    } finally {
        if (session) {
            await session.endSession();
        }
    }

    if (outcome.type === 'empty-source') {
        return res.status(404).json({
            message: 'No meal plan was found for the source week'
        });
    }

    if (outcome.type === 'target-not-empty') {
        return res.status(409).json({
            code: 'TARGET_WEEK_NOT_EMPTY',
            message: 'The target week already contains meals. Confirm overwrite to replace them.'
        });
    }

    return res.status(201).json(outcome.entries);
}

// POST /api/meal-plans
async function createMealPlan(req, res) {
    try {
        const { date, mealSlot, recipe } = req.body;
        const requestedServings = req.body.servings;

        if (!isValidDate(date)) {
            return res.status(400).json({
                message: 'Invalid date format. Use YYYY-MM-DD'
            });
        }

        if (!['breakfast', 'lunch', 'dinner'].includes(mealSlot)) {
            return res.status(400).json({
                message: 'Invalid meal slot'
            });
        }

        if (!mongoose.isValidObjectId(recipe)) {
            return res.status(400).json({
                message: 'Invalid recipe ID'
            });
        }

        if (
            requestedServings !== undefined &&
            !isValidServings(requestedServings)
        ) {
            return res.status(400).json({
                message: 'Servings must be a positive integer'
            });
        }

        const existingRecipe = await Recipe.findOne({
            _id: recipe,
            createdBy: req.userId
        });

        if (!existingRecipe) {
            return res.status(404).json({
                message: 'Recipe not found'
            });
        }

        const mealPlan = await MealPlan.create({
            user: req.userId,
            date,
            mealSlot,
            recipe,
            servings: requestedServings ?? existingRecipe.servings
        });
        await mealPlan.populate('recipe', 'name servings');

        return res.status(201).json(mealPlan);
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: 'This recipe is already in this meal slot'
            });
        }

        if (error.name === 'ValidationError' || error.name === 'CastError') {
            return res.status(400).json({
                message: error.message
            });
        }

        console.error('Create meal plan error:', error);

        return res.status(500).json({
            message: 'Failed to create meal plan'
        });
    }
}

// PUT /api/meal-plans/:id
async function updateMealPlan(req, res) {
    try {
        const { id } = req.params;
        const { recipe } = req.body;
        const { servings } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: 'Invalid meal plan ID'
            });
        }

        if (recipe !== undefined && !mongoose.isValidObjectId(recipe)) {
            return res.status(400).json({
                message: 'Invalid recipe ID'
            });
        }

        if (servings !== undefined && !isValidServings(servings)) {
            return res.status(400).json({
                message: 'Servings must be a positive integer'
            });
        }

        if (recipe === undefined && servings === undefined) {
            return res.status(400).json({
                message: 'Provide a recipe or servings to update'
            });
        }

        if (recipe !== undefined) {
            const existingRecipe = await Recipe.findOne({
                _id: recipe,
                createdBy: req.userId
            });

            if (!existingRecipe) {
                return res.status(404).json({
                    message: 'Recipe not found'
                });
            }
        }

        const updates = {};
        if (recipe !== undefined) updates.recipe = recipe;
        if (servings !== undefined) updates.servings = servings;

        const mealPlan = await MealPlan.findOneAndUpdate(
            {
                _id: id,
                user: req.userId
            },
            { $set: updates },
            {
                new: true,
                runValidators: true
            }
        ).populate('recipe', 'name servings');

        if (!mealPlan) {
            return res.status(404).json({
                message: 'Meal plan not found'
            });
        }

        return res.status(200).json(mealPlan);
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: 'This recipe is already in this meal slot'
            });
        }

        if (error.name === 'ValidationError' || error.name === 'CastError') {
            return res.status(400).json({
                message: error.message
            });
        }

        console.error('Update meal plan error:', error);

        return res.status(500).json({
            message: 'Failed to update meal plan'
        });
    }
}

// DELETE /api/meal-plans/:id
async function deleteMealPlan(req, res) {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: 'Invalid meal plan ID'
            });
        }

        const mealPlan = await MealPlan.findOneAndDelete({
            _id: req.params.id,
            user: req.userId
        });

        if (!mealPlan) {
            return res.status(404).json({
                message: 'Meal plan not found'
            });
        }

        return res.status(200).json({
            message: 'Meal plan deleted successfully'
        });
    } catch (error) {
        console.error('Delete meal plan error:', error);

        return res.status(500).json({
            message: 'Failed to delete meal plan'
        });
    }
}

module.exports = {
    getMealPlans,
    copyMealPlanWeek,
    createMealPlan,
    updateMealPlan,
    deleteMealPlan
};