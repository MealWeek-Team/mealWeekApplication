import { ApiError } from '../api/clients'
import { listMealPlans } from '../api/mealPlans'
import { startOfWeek, fromIsoDate, toIsoDate, formatWeekRange } from '../utils/week'

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth.ts'
import { deleteRecipe, listMyRecipes, DIETARY_TAGS, type Recipe } from '../api/recipes'
import { getIngredientCatalog, type Ingredient } from '../api/ingredients'

export default function RecipesPage() {
  const { user } = useAuth()
  const [blockedRecipe, setBlockedRecipe] = useState<Recipe | null>(null)
  const [affectedWeeks, setAffectedWeeks] = useState<string[]>([])
  const [checkingWeeks, setCheckingWeeks] = useState(false)
  const [weeksError, setWeeksError] = useState(false)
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

    getIngredientCatalog()
      .then((catalog) => {
        if (!cancelled) {
          setIngredients(catalog)
          setCatalogError('')
        }
      })
      .catch(() => {
        if (!cancelled) setCatalogError('Ingredient search is currently unavailable.')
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
    if (!window.confirm(`Delete "${recipe.name}"?`)) return

    setError('')
    try {
      await deleteRecipe(recipe.id)
      setRecipes((previous) => previous.filter((item) => item.id !== recipe.id))
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setBlockedRecipe(recipe)
        setAffectedWeeks([])
        setWeeksError(false)
        setCheckingWeeks(true)

        try {
          const plans = await listMealPlans()

          const weeks = plans
            .filter((entry) => entry.recipe.id === recipe.id)
            .map((entry) =>
              toIsoDate(startOfWeek(fromIsoDate(entry.date)))
            )

          setAffectedWeeks([...new Set(weeks)].sort())
        } catch {
          setWeeksError(true)
        } finally {
          setCheckingWeeks(false)
        }

        return
      }

      setError(err instanceof Error ? err.message : 'Delete failed.')
    }
  }

  if (loading) return <div>Loading...</div>

  return (
    <>
      {blockedRecipe && (
        <div className="meal-modal-overlay">
          <section
            className="meal-modal recipe-warning-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="recipe-warning-title"
          >
            <div className="recipe-warning-icon" aria-hidden="true">
              ⚠
            </div>

            <h2 id="recipe-warning-title">
              {blockedRecipe.name} can't be deleted
            </h2>

            <p className="muted">
              This recipe is currently used in your meal plan.
            </p>

            <div className="affected-weeks">
              <h3>Affected weeks</h3>

              {checkingWeeks ? (
                <p className="muted">Checking meal plans...</p>
              ) : weeksError || affectedWeeks.length === 0 ? (
                <p className="muted">
                  The affected weeks could not be identified.
                  Please check your meal plans.
                </p>
              ) : (
                affectedWeeks.map((week) => (
                  <Link
                    key={week}
                    className="affected-week-link"
                    to={`/planner?weekStart=${week}`}
                  >
                    <span>
                      {formatWeekRange(fromIsoDate(week))}
                    </span>
                    <span>Open →</span>
                  </Link>
                ))
              )}
            </div>

            <div className="meal-modal-note">
              Remove this recipe from your meal plans first,
              then try deleting it again.
            </div>

            <div className="meal-modal-actions">
              <button
                type="button"
                className="btn"
                disabled={checkingWeeks}
                onClick={() => setBlockedRecipe(null)}
              >
                Close
              </button>

              {!checkingWeeks && (
                <Link
                  className="btn btn-primary"
                  to={affectedWeeks.length > 0
                    ? `/planner?weekStart=${affectedWeeks[0]}`
                    : '/planner'}
                >
                  Open plan
                </Link>
              )}
            </div>
          </section>
        </div>
      )}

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
          {filteredRecipes.map((recipe) => (
            <li key={recipe.id} className="card recipe-card">
              <div>
                <h2>{recipe.name}</h2>
                <p className="muted">
                  {recipe.prepMinutes} min - {recipe.servings} servings - {recipe.ingredients.length} ingredients
                </p>
                <div className="tags">
                  {recipe.tags.map((tag) => (
                    <span key={tag} className="tag">{tag}</span>
                  ))}
                </div>
              </div>

              <div className="actions">
                <Link to={`/recipes/${recipe.id}/edit`} className="btn">
                  Edit
                </Link>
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
