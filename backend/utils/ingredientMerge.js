function mergeRecipeIngredientReferences(ingredients, sourceId, targetId) {
    const matches = item =>
        item.ingredient.equals(sourceId) || item.ingredient.equals(targetId);
    const firstIndex = ingredients.findIndex(matches);

    if (firstIndex === -1) return ingredients;

    const combinedQuantity = ingredients
        .filter(matches)
        .reduce((total, item) => total + item.quantity, 0);
    const updatedIngredients = ingredients.filter(item => !matches(item));

    updatedIngredients.splice(firstIndex, 0, {
        ingredient: targetId,
        quantity: combinedQuantity
    });

    return updatedIngredients;
}

module.exports = { mergeRecipeIngredientReferences };
