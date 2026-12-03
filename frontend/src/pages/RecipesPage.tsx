
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth.ts'
import {
  listMyRecipes,
  type Recipe,
  deleteRecipe,
  isUsedInPlan,
  DIETARY_TAGS
} from '../api/recipes'
import { getIngredientCatalog, type Ingredient } from '../api/ingredients'

export default function RecipesPage() {
  const { user } = useAuth()
  const [recipes, setRecipes] = useState<Recipe[]>([])
  const [ingredients, setIngredients] = useState<Ingredient[]>([])
  const [search, setSearch] = useState('')
  const [maxPrepTime, setMaxPrepTime] = useState('')
  const [dietaryTag, setDietaryTag] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [catalogError, setCatalogError] = useState('')

  useEffect(() => {
    if (!user) return

    let cancelled = false

    listMyRecipes(user.id)
      .then((list) => {
        if (!cancelled) setRecipes(list)
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load recipes.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    getIngredientCatalog()
      .then((catalog) => {
        if (!cancelled) {
          setIngredients(catalog)
          setCatalogError('')
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCatalogError('Ingredient search is currently unavailable.')
        }
      })

    return () => {
      cancelled = true
    }
  }, [user])

  const query = search.trim().toLowerCase()

  const filteredRecipes = recipes.filter((recipe) => {
    const matchesName = recipe.name.toLowerCase().includes(query)

    const matchesIngredient = recipe.ingredients.some((item) =>
      ingredients.some((ingredient) =>
        ingredient.id === item.ingredientId &&
        ingredient.name.toLowerCase().includes(query)
      )
    )

    const matchesTime =
      maxPrepTime === '' ||
      recipe.prepMinutes <= Number(maxPrepTime)

    const matchesDiet =
      dietaryTag === '' ||
      recipe.tags.includes(dietaryTag)

    return (matchesName || matchesIngredient) &&
      matchesTime &&
      matchesDiet
  })

  async function handleDelete(recipe: Recipe) {
    if (!user) return
    if (!window.confirm(`Delete "${recipe.name}"?`)) return

    setError('')

    try {
      await deleteRecipe(recipe.id, user.id)
      setRecipes((prev) => prev.filter((r) => r.id !== recipe.id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.')
    }
  }

  if (loading) return <div>Loading...</div>

  return (
    <>
      <div className="page-header">
        <h1>My Recipes</h1>
        <Link className="btn btn-primary" to="/recipes/new">
          + New recipe
        </Link>
      </div>

      <input
        type="search"
        aria-label="Search recipes by name or ingredient"
        placeholder="Search by recipe name or ingredient..."
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        style={{
          width: '100%',
          padding: '12px',
          marginBottom: '16px',
          border: '1px solid #ccc',
          borderRadius: '8px',
          boxSizing: 'border-box'
        }}
      />

      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '16px',
        alignItems: 'end',
        marginBottom: '16px'
      }}>
        <label style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '6px'
        }}>
          Maximum preparation time
          <select
            value={maxPrepTime}
            onChange={(event) => setMaxPrepTime(event.target.value)}
          >
            <option value="">Any time</option>
            <option value="15">15 minutes</option>
            <option value="30">30 minutes</option>
            <option value="45">45 minutes</option>
            <option value="60">60 minutes</option>
          </select>
        </label>

        <label style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '6px'
        }}>
          Dietary tag
          <select
            value={dietaryTag}
            onChange={(event) => setDietaryTag(event.target.value)}
          >
            <option value="">All diets</option>
            {DIETARY_TAGS.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          className="btn"
          onClick={() => {
            setSearch('')
            setMaxPrepTime('')
            setDietaryTag('')
          }}
        >
          Clear filters
        </button>
      </div>

      {error && <p role="alert" className="error">{error}</p>}
      {catalogError && <p role="alert" className="error">{catalogError}</p>}

      {error && recipes.length === 0 ? null : recipes.length === 0 ? (
        <p className="muted">No recipes yet. Create your first one.</p>
      ) : filteredRecipes.length === 0 ? (
        <p className="muted">No matching recipes found.</p>
      ) : (
        <ul className="recipe-list">
          {filteredRecipes.map((r) => (
            <li key={r.id} className="card recipe-card">
              <div>
                <h2>{r.name}</h2>

                <p className="muted">
                  {r.prepMinutes} min · {r.ingredients.length} ingredients
                  {isUsedInPlan(r.id) && ' · used in a meal plan'}
                </p>

                <div className="tags">
                  {r.tags.map((t) => (
                    <span key={t} className="tag">{t}</span>
                  ))}
                </div>
              </div>

              <div className="actions">
                <Link to={`/recipes/${r.id}/edit`} className="btn">
                  Edit
                </Link>

                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => handleDelete(r)}
                  disabled={isUsedInPlan(r.id)}
                  title={isUsedInPlan(r.id) ? 'Used in a meal plan' : undefined}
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
