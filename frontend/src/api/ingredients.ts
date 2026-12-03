import { apiFetch } from './clients'

export type Ingredient = {
    id: string
    name: string
    unit: string
    category?: string
}

export function getIngredientCatalog() {
    return apiFetch<Ingredient[]>('/api/ingredients')
}

export function isValidQuantity(quantity: string) {
    return (
        quantity.trim() !== '' &&
        Number.isFinite(Number(quantity)) &&
        Number(quantity) > 0
    )
}

export function createIngredient(
    name: string,
    unit: string,
    category?: string
) {
    return apiFetch<unknown>('/api/ingredients', {
        method: 'POST',
        body: JSON.stringify({ name, unit, category })
    })
}

export function renameIngredient(id: string, name: string) {
    return apiFetch<unknown>(`/api/ingredients/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ name })
    })
}

export function mergeIngredient(id: string, targetId: string) {
    return apiFetch<{
        message: string
        updatedRecipes: number
    }>(`/api/ingredients/${id}/merge`, {
        method: 'POST',
        body: JSON.stringify({ targetId })
    })
}

export function deleteIngredient(id: string) {
    return apiFetch<{ message: string }>(
        `/api/ingredients/${id}`,
        {
            method: 'DELETE'
        }
    )
}