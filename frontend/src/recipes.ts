export interface Recipe {
  id: number
  name: string
  ingredients: string[]
}

export const recipes: Recipe[] = [
  {
    id: 1,
    name: 'Chicken Pasta',
    ingredients: ['Chicken', 'Pasta', 'Garlic', 'Cream'],
  },
  {
    id: 2,
    name: 'Greek Salad',
    ingredients: ['Tomato', 'Cucumber', 'Feta', 'Olive oil'],
  },
  {
    id: 3,
    name: 'Tomato Soup',
    ingredients: ['Tomato', 'Onion', 'Garlic'],
  },
  {
    id: 4,
    name: 'Chicken Rice Bowl',
    ingredients: ['Chicken', 'Rice', 'Carrot'],
  },
  {
    id: 5,
    name: 'Avocado Toast',
    ingredients: ['Avocado', 'Bread', 'Egg'],
  },
  {
    id: 6,
    name: 'Banana Pancakes',
    ingredients: ['Banana', 'Egg', 'Flour', 'Milk'],
  },
]