import { useState } from 'react'
import type { Recipe } from '../recipes'

interface RecipeSearchProps {
  recipes: Recipe[]
}

function RecipeSearch({ recipes }: RecipeSearchProps) {
  const [search, setSearch] = useState('')

  const query = search.trim().toLowerCase()

  const filteredRecipes = recipes.filter((recipe) =>
    recipe.name.toLowerCase().includes(query) ||
    recipe.ingredients.some((ingredient) =>
      ingredient.toLowerCase().includes(query)
    )
  )

  return (
    <section className="recipe-search">
      <h1>Find a recipe</h1>

      <label htmlFor="recipe-search">
        Search by name or ingredient
      </label>

      <input
        id="recipe-search"
        type="search"
        placeholder="Search recipes..."
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />

      <p>{filteredRecipes.length} recipes found</p>

      {filteredRecipes.length === 0 ? (
        <p>No recipes found. Try another search.</p>
      ) : (
        <div className="recipe-results">
          {filteredRecipes.map((recipe) => (
            <article key={recipe.id} className="recipe-card">
              <h2>{recipe.name}</h2>
              <p>{recipe.ingredients.join(', ')}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export default RecipeSearch
