import { apiFetch } from './clients'

export type ShoppingItem = {
  ingredientId: string
  name: string
  unit: string
  quantity: number
}

export type ShoppingList = {
  weekStart: string
  items: ShoppingItem[]
}

export async function generateShoppingList(weekStart: string): Promise<ShoppingList> {
  const params = new URLSearchParams({ weekStart })
  return apiFetch<ShoppingList>(`/api/shopping-lists/generate?${params}`)
}