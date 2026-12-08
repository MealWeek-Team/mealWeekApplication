import { apiFetch } from './clients'

export type MealSlot = 'breakfast' | 'lunch' | 'dinner'

export type MealPlanEntry = {
    id: string
    date: string
    mealSlot: MealSlot
    servings: number
    recipe: {
        id: string
        name: string
        servings: number
    }
}

type ApiMealPlanEntry = {
    _id: string
    date: string
    mealSlot: MealSlot
    servings: number
    recipe: {
        _id: string
        name: string
        servings: number
    }
}

function fromApiMealPlan(entry: ApiMealPlanEntry): MealPlanEntry {
    return {
        id: entry._id,
        date: entry.date,
        mealSlot: entry.mealSlot,
        servings: entry.servings,
        recipe: {
            id: entry.recipe._id,
            name: entry.recipe.name,
            servings: entry.recipe.servings,
        },
    }
}

export async function listMealPlans(
    from?: string,
    to?: string
): Promise<MealPlanEntry[]> {
    const params = new URLSearchParams()

    if (from) params.set('from', from)
    if (to) params.set('to', to)

    const query = params.toString()

    const entries = await apiFetch<ApiMealPlanEntry[]>(
        `/api/meal-plans${query ? `?${query}` : ''}`
    )

    return entries.map(fromApiMealPlan)
}

export async function createMealPlan(input: {
    date: string
    mealSlot: MealSlot
    recipe: string
    servings: number
}): Promise<MealPlanEntry> {
    const entry = await apiFetch<ApiMealPlanEntry>(
        '/api/meal-plans',
        {
            method: 'POST',
            body: JSON.stringify(input),
        }
    )

    return fromApiMealPlan(entry)
}

export async function updateMealPlanServings(
    id: string,
    servings: number
): Promise<MealPlanEntry> {
    const entry = await apiFetch<ApiMealPlanEntry>(
        `/api/meal-plans/${encodeURIComponent(id)}`,
        {
            method: 'PUT',
            body: JSON.stringify({ servings }),
        }
    )

    return fromApiMealPlan(entry)
}

export async function deleteMealPlan(id: string): Promise<void> {
    await apiFetch<{ message: string }>(
        `/api/meal-plans/${encodeURIComponent(id)}`,
        { method: 'DELETE' }
    )
}

export async function replaceMealPlanRecipe(
    id: string,
    recipe: string
): Promise<MealPlanEntry> {
    const entry = await apiFetch<ApiMealPlanEntry>(
        `/api/meal-plans/${encodeURIComponent(id)}`,
        {
            method: 'PUT',
            body: JSON.stringify({ recipe }),
        }
    )

    return fromApiMealPlan(entry)
}