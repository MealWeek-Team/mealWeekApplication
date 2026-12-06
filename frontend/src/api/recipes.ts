import { apiFetch } from './clients'

export type RecipeIngredient = {
    ingredientId: string
    quantity: number
}

export type Recipe = {
    id: string
    ownerId: string
    name: string
    prepMinutes: number
    servings: number
    tags: string[]
    ingredients: RecipeIngredient[]
    instructions: string
}

export const DIETARY_TAGS = ['vegetarian', 'vegan', 'gluten-free', 'dairy-free']

export type RecipeInput = Omit<Recipe, 'id' | 'ownerId'>

type ApiRecipe = {
    _id: string
    createdBy: string
    name: string
    prepMinutes: number
    servings?: number
    tags: string[]
    ingredients: { ingredient: string | { _id: string }; quantity: number }[]
    instructions: string
}

function fromApiRecipe(recipe: ApiRecipe): Recipe {
    return {
        id: recipe._id,
        ownerId: recipe.createdBy,
        name: recipe.name,
        prepMinutes: recipe.prepMinutes,
        servings: recipe.servings ?? 1,
        tags: recipe.tags,
        ingredients: recipe.ingredients.map((item) => ({
            ingredientId: typeof item.ingredient === 'string'
                ? item.ingredient
                : item.ingredient._id,
            quantity: item.quantity,
        })),
        instructions: recipe.instructions,
    }
}

function toApiRecipe(input: RecipeInput) {
    return {
        name: input.name,
        prepMinutes: input.prepMinutes,
        servings: input.servings,
        tags: input.tags,
        ingredients: input.ingredients.map((item) => ({
            ingredient: item.ingredientId,
            quantity: item.quantity,
        })),
        instructions: input.instructions,
    }
}

export async function listMyRecipes(): Promise<Recipe[]> {
    const recipes = await apiFetch<ApiRecipe[]>('/api/recipes')
    return recipes.map(fromApiRecipe)
}

export async function deleteRecipe(id: string): Promise<void> {
    await apiFetch<{ message: string }>(`/api/recipes/${encodeURIComponent(id)}`, {
        method: 'DELETE',
    })
}

export async function createRecipe(input: RecipeInput): Promise<Recipe> {
    const recipe = await apiFetch<ApiRecipe>('/api/recipes', {
        method: 'POST',
        body: JSON.stringify(toApiRecipe(input)),
    })
    return fromApiRecipe(recipe)
}

export async function getRecipe(id: string): Promise<Recipe> {
    const recipe = await apiFetch<ApiRecipe>(`/api/recipes/${encodeURIComponent(id)}`)
    return fromApiRecipe(recipe)
}

export async function updateRecipe(id: string, input: RecipeInput): Promise<Recipe> {
    const recipe = await apiFetch<ApiRecipe>(`/api/recipes/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(toApiRecipe(input)),
    })
    return fromApiRecipe(recipe)
}
