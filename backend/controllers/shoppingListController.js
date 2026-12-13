const MealPlan = require('../models/MealPlan');
const { buildShoppingList } = require('../utils/shoppingList');

function isValidDate(date) {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return false;
    }

    const parsedDate = new Date(`${date}T00:00:00.000Z`);

    return !Number.isNaN(parsedDate.getTime()) &&
        parsedDate.toISOString().slice(0, 10) === date;
}

async function generateShoppingList(req, res) {
    try {
        const { weekStart } = req.query;

        if (!isValidDate(weekStart)) {
            return res.status(400).json({
                message: 'Invalid weekStart. Use YYYY-MM-DD'
            });
        }

        const start = new Date(`${weekStart}T00:00:00.000Z`);

        if (start.getUTCDay() !== 1) {
            return res.status(400).json({
                message: 'weekStart must be a Monday'
            });
        }

        const end = new Date(start);
        end.setUTCDate(end.getUTCDate() + 6);
        const weekEnd = end.toISOString().slice(0, 10);

        const mealPlans = await MealPlan.find({
            user: req.userId,
            date: { $gte: weekStart, $lte: weekEnd }
        }).populate({
            path: 'recipe',
            select: 'servings ingredients',
            populate: {
                path: 'ingredients.ingredient',
                select: 'name unit'
            }
        });

        return res.status(200).json({
            weekStart,
            items: buildShoppingList(mealPlans)
        });
    } catch (error) {
        console.error('Generate shopping list error:', error);

        return res.status(500).json({
            message: 'Failed to generate shopping list'
        });
    }
}

module.exports = { generateShoppingList };
