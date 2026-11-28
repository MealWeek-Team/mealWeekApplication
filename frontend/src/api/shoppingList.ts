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
  await new Promise((resolve) => setTimeout(resolve, 500))
  return {
    weekStart,
    items: [
      { ingredientId: '1', name: 'Milk', unit: 'l', quantity: 2 },
      { ingredientId: '2', name: 'Chicken', unit: 'kg', quantity: 2 },
      { ingredientId: '3', name: 'Cheese', unit: 'pcs', quantity: 2 },
    ],
  }
}