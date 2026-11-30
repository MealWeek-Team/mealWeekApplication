function buildShoppingList(mealPlans) {
    const totals = new Map();

    for (const mealPlan of mealPlans) {
        const recipe = mealPlan.recipe;
        const baseServings = recipe?.servings;
        const plannedServings = mealPlan.servings;

        if (
            !recipe ||
            !Array.isArray(recipe.ingredients) ||
            !Number.isInteger(baseServings) ||
            baseServings < 1 ||
            !Number.isInteger(plannedServings) ||
            plannedServings < 1
        ) {
            throw new Error('Meal plan contains invalid recipe or servings data');
        }

        const multiplier = plannedServings / baseServings;

        for (const recipeIngredient of recipe.ingredients) {
            const ingredient = recipeIngredient?.ingredient;
            const rawId = ingredient?._id ?? ingredient?.id;

            if (
                !ingredient ||
                !rawId ||
                typeof ingredient.name !== 'string' ||
                !ingredient.name.trim() ||
                typeof ingredient.unit !== 'string' ||
                !ingredient.unit.trim() ||
                !Number.isFinite(recipeIngredient.quantity) ||
                recipeIngredient.quantity <= 0
            ) {
                throw new Error('Recipe contains invalid ingredient data');
            }

            const ingredientId = String(rawId);
            const normalizedUnit = ingredient.unit.trim().toLowerCase();
            const key = `${ingredientId}:${normalizedUnit}`;
            const existing = totals.get(key);
            const quantity = recipeIngredient.quantity * multiplier;

            if (existing) {
                existing.quantity += quantity;
            } else {
                totals.set(key, {
                    ingredientId,
                    name: ingredient.name,
                    unit: ingredient.unit,
                    quantity
                });
            }
        }
    }

    return [...totals.values()].sort((a, b) => a.name.localeCompare(b.name));
}

module.exports = { buildShoppingList };
