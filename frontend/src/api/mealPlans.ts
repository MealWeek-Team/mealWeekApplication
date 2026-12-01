export const SLOTS = ['breakfast', 'lunch', 'dinner'] as const;

export type MealSlot = typeof SLOTS[number];

export type RecipeSummary = {
    _id: string
    name: string
};

export type MealPlan = {
    _id: string
    date: string
    mealSlot: MealSlot
    recipe: RecipeSummary
};

const STORAGE_KEY = 'mealweek.mealPlans'

function load(): MealPlan[] {
    const data = localStorage.getItem(STORAGE_KEY)

    if (!data) return [];

    return JSON.parse(data) as MealPlan[];
};

function save(meals: MealPlan[]): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(meals))
};

const wait = () => new Promise((resolve) => setTimeout(resolve, 300));

export async function listMealPlans(from: string, to: string): Promise<MealPlan[]> {
    await wait();
    return load().filter((m) => m.date >= from && m.date <= to)
};

export async function addMeal(date: string, mealSlot: MealSlot, recipe: RecipeSummary): Promise<MealPlan> {
    await wait();

    const meals = load()
    const exists = meals.some(
        (m) => m.date === date && m.mealSlot === mealSlot
    )

    if (exists) {
        throw new Error('This meal slot already has a recipe')
    }
    const newMeal: MealPlan = {
        _id: crypto.randomUUID(),
        date,
        mealSlot,
        recipe
    }

    save([...meals, newMeal])

    return newMeal;

};

export async function replaceMeal(id: string, recipe: RecipeSummary): Promise<MealPlan> {
    await wait();

    const meals = load()

    const mealIndex = meals.findIndex((m) => m._id === id);

    if (mealIndex === -1) {
        throw new Error('Meal plan not found')
    }

    meals[mealIndex].recipe = recipe;
    save(meals)

    return meals[mealIndex]

};

export async function removeMeal(id: string): Promise<void> {

    await wait();
    const meals = load()
    const remainingMeals = meals.filter((m) => m._id !== id)
    if (remainingMeals.length === meals.length) {
        throw new Error('Meal plan not found')
    }

    save(remainingMeals)
};
