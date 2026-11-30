import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth.ts'
import { deleteRecipe, listMyRecipes, type Recipe } from '../api/recipes'

export default function RecipesPage() {
  const { user } = useAuth()
  const [recipes, setRecipes] = useState<Recipe[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user) return

    let cancelled = false
    listMyRecipes()
      .then((list) => {
        if (!cancelled) setRecipes(list)
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load recipes.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [user])

  async function handleDelete(recipe: Recipe) {
    if (!window.confirm(`Delete "${recipe.name}"?`)) return

    setError('')
    try {
      await deleteRecipe(recipe.id)
      setRecipes((previous) => previous.filter((item) => item.id !== recipe.id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.')
    }
  }

  if (loading) return <div>Loading...</div>

  return (
    <>
      <div className="page-header">
        <h1>My Recipes</h1>
        <Link className="btn btn-primary" to="/recipes/new">+ New recipe</Link>
      </div>

      {error && <p role="alert" className="error">{error}</p>}

      {recipes.length === 0 ? (
        <p className="muted">No recipes yet. Create your first one.</p>
      ) : (
        <ul className="recipe-list">
          {recipes.map((recipe) => (
            <li key={recipe.id} className="card recipe-card">
              <div>
                <h2>{recipe.name}</h2>
                <p className="muted">
                  {recipe.prepMinutes} min - {recipe.servings} servings - {recipe.ingredients.length} ingredients
                </p>
                <div className="tags">
                  {recipe.tags.map((tag) => <span key={tag} className="tag">{tag}</span>)}
                </div>
              </div>

              <div className="actions">
                <Link to={`/recipes/${recipe.id}/edit`} className="btn">Edit</Link>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => handleDelete(recipe)}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
