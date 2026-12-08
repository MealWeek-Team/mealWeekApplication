import CopyPlanModal from '../components/CopyPlanModal'
import { Fragment, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  addDays,
  formatWeekRange,
  fromIsoDate,
  startOfWeek,
  toIsoDate,
  weekDays,
} from '../utils/week'
import { useAuth } from '../auth/useAuth'
import {
  createMealPlan,
  deleteMealPlan,
  listMealPlans,
  updateMealPlanServings,
  replaceMealPlanRecipe,
  type MealPlanEntry,
  type MealSlot,
} from '../api/mealPlans'
import { listMyRecipes, type Recipe } from '../api/recipes'

const SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner']

const SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
}

function cellKey(date: string, slot: MealSlot) {
  return `${date}:${slot}`
}

function formatServings(servings: number) {
  return `${servings} ${servings === 1 ? 'serving' : 'servings'}`
}

export default function PlannerPage() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()

  const [weekStart, setWeekStart] = useState(() => {
    const requested = searchParams.get('weekStart')

    if (requested && /^\d{4}-\d{2}-\d{2}$/.test(requested)) {
      const date = fromIsoDate(requested)

      if (!Number.isNaN(date.getTime()) && toIsoDate(date) === requested) {
        return startOfWeek(date)
      }
    }

    return startOfWeek(new Date())
  })
  const [entries, setEntries] = useState<MealPlanEntry[]>([])
  const [recipes, setRecipes] = useState<Recipe[]>([])
  const [selectedRecipe, setSelectedRecipe] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [savingKey, setSavingKey] = useState('')
  const [expandedEntryId, setExpandedEntryId] = useState('')
  const [addingCell, setAddingCell] = useState('')
  const [replacingId, setReplacingId] = useState('')
  const [replacementRecipe, setReplacementRecipe] = useState('')
  const [error, setError] = useState('')

  const [copyOpen, setCopyOpen] = useState(false)

  const navigate = useNavigate()
  const days = weekDays(weekStart)
  const weekStartIso = toIsoDate(weekStart)
  const weekEndIso = toIsoDate(addDays(weekStart, 6))

  useEffect(() => {
    if (!user) return

    let cancelled = false

    Promise.all([
      listMealPlans(weekStartIso, weekEndIso),
      listMyRecipes(),
    ])
      .then(([weekEntries, userRecipes]) => {
        if (cancelled) return
        setEntries(weekEntries)
        setRecipes(userRecipes)
      })
      .catch((err) => {
        if (!cancelled) {
          setEntries([])
          setRecipes([])
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load the weekly plan.'
          )
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [user, weekStartIso, weekEndIso])

  function handleGenerate() {
    navigate(`/shopping-list?weekStart=${weekStartIso}`)
  }

  function shiftWeek(offset: number) {
    if (savingKey) return

    setError('')
    setLoading(true)
    setExpandedEntryId('')
    setReplacingId('')
    setReplacementRecipe('')
    setAddingCell('')
    setWeekStart((previous) => addDays(previous, offset))
  }

  async function handleAddRecipe(date: string, slot: MealSlot) {
    if (savingKey) return

    const key = cellKey(date, slot)
    const recipeId = selectedRecipe[key]
    const recipe = recipes.find((item) => item.id === recipeId)

    if (!recipe) return

    setError('')
    setSavingKey(key)

    try {
      const entry = await createMealPlan({
        date,
        mealSlot: slot,
        recipe: recipe.id,
        servings: recipe.servings,
      })

      setEntries((previous) => [...previous, entry])
      setAddingCell('')

      setSelectedRecipe((previous) => ({
        ...previous,
        [key]: '',
      }))
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to add recipe to the plan.'
      )
    } finally {
      setSavingKey('')
    }
  }

  async function handleChangeServings(
    entry: MealPlanEntry,
    change: number
  ) {
    if (savingKey) return

    const servings = entry.servings + change

    if (!Number.isInteger(servings) || servings < 1) {
      return
    }

    setError('')
    setSavingKey(entry.id)

    try {
      const updated = await updateMealPlanServings(
        entry.id,
        servings
      )

      setEntries((previous) =>
        previous.map((item) =>
          item.id === updated.id ? updated : item
        )
      )
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to update servings.'
      )
    } finally {
      setSavingKey('')
    }
  }

  async function handleReplace(entry: MealPlanEntry) {
    if (savingKey || !replacementRecipe || replacementRecipe === entry.recipe.id) return
    setError('')
    setSavingKey(entry.id)
    try {
      const updated = await replaceMealPlanRecipe(entry.id, replacementRecipe)
      setEntries((previous) => previous.map((item) => item.id === updated.id ? updated : item))
      setReplacingId('')
      setReplacementRecipe('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to replace recipe.')
    } finally {
      setSavingKey('')
    }
  }

  async function handleRemove(entry: MealPlanEntry) {
    if (savingKey) return

    setError('')
    setSavingKey(entry.id)

    try {
      await deleteMealPlan(entry.id)

      setEntries((previous) =>
        previous.filter((item) => item.id !== entry.id)
      )

      setExpandedEntryId((current) =>
        current === entry.id ? '' : current
      )
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to remove recipe from the plan.'
      )
    } finally {
      setSavingKey('')
    }
  }

  return (
    <>
      {copyOpen && (
        <CopyPlanModal
          weekStart={weekStart}
          entries={entries}
          onClose={() => setCopyOpen(false)}
          onCopied={(created) =>
            setEntries((previous) => [...previous, ...created])
          }
        />
      )}

      <div className="page-header planner-header">
        <div>
          <h1>Week plan</h1>
          <p className="muted">
            {formatWeekRange(weekStart)}
          </p>
        </div>

        <div className="actions">
          <button
            type="button"
            className="btn"
            disabled={Boolean(savingKey)}
            onClick={() => shiftWeek(-7)}
          >
            Previous
          </button>

          <button
            type="button"
            className="btn"
            disabled={Boolean(savingKey)}
            onClick={() => shiftWeek(7)}
          >
            Next
          </button>

          <button
            type="button"
            className="btn copy-plan-button"
            disabled={Boolean(savingKey) || loading}
            onClick={() => setCopyOpen(true)}
          >
            ⧉ Copy previous plan
          </button>

          <button
            type="button"
            className="btn btn-primary"
            disabled={Boolean(savingKey) || loading}
            onClick={handleGenerate}
          >
            Generate shopping list
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}

      {recipes.length === 0 && !loading && (
        <p className="muted">
          Create a recipe before adding meals to your plan.{' '}
          <Link to="/recipes/new">Create recipe</Link>
        </p>
      )}

      {loading ? (
        <p>Loading weekly plan...</p>
      ) : (
        <>
          <div className="card planner-grid">
            <div />

            {days.map((day) => (
              <div
                key={toIsoDate(day)}
                className="planner-day"
              >
                {day.toLocaleDateString('en-GB', {
                  weekday: 'short',
                  day: 'numeric',
                })}
              </div>
            ))}

            {SLOTS.map((slot) => (
              <Fragment key={slot}>
                <div className="planner-slot-label">
                  {SLOT_LABELS[slot]}
                </div>

                {days.map((day) => {
                  const date = toIsoDate(day)
                  const key = cellKey(date, slot)

                  const cellEntries = entries.filter(
                    (entry) =>
                      entry.date === date &&
                      entry.mealSlot === slot
                  )

                  return (
                    <div key={date} className="planner-cell">
                      {cellEntries.map((entry) => (
                        <div
                          key={entry.id}
                          className={`planner-entry${
                            expandedEntryId === entry.id
                              ? ' is-expanded'
                              : ''
                          }`}
                        >
                          <button
                            type="button"
                            className="planner-entry-toggle"
                            aria-label={`Edit ${entry.recipe.name}, ${formatServings(entry.servings)}`}
                            aria-expanded={
                              expandedEntryId === entry.id
                            }
                            aria-controls={
                              expandedEntryId === entry.id
                                ? `planner-entry-details-${entry.id}`
                                : undefined
                            }
                            title={entry.recipe.name}
                            onClick={() => {
                              setReplacingId('')
                              setReplacementRecipe('')
                              setExpandedEntryId((current) =>
                                current === entry.id
                                  ? ''
                                  : entry.id
                              )
                            }}
                          >
                            <span>{entry.recipe.name}</span>
                            <span aria-hidden="true"> ⋯</span>
                          </button>

                          {expandedEntryId !== entry.id && (
                            <span className="planner-serving-count">
                              {formatServings(entry.servings)}
                            </span>
                          )}

                          {expandedEntryId === entry.id && (
                            <div
                              id={`planner-entry-details-${entry.id}`}
                              className="planner-entry-details"
                            >
                              <div
                                className="planner-servings"
                                aria-busy={savingKey === entry.id}
                              >
                                <button
                                  type="button"
                                  className="serving-button"
                                  aria-label={`Decrease servings for ${entry.recipe.name}`}
                                  disabled={
                                    entry.servings <= 1 ||
                                    Boolean(savingKey)
                                  }
                                  onClick={() =>
                                    handleChangeServings(entry, -1)
                                  }
                                >
                                  −
                                </button>

                                <span
                                  className="planner-serving-count"
                                  aria-live="polite"
                                >
                                  {formatServings(entry.servings)}
                                </span>

                                <button
                                  type="button"
                                  className="serving-button"
                                  aria-label={`Increase servings for ${entry.recipe.name}`}
                                  disabled={Boolean(savingKey)}
                                  onClick={() =>
                                    handleChangeServings(entry, 1)
                                  }
                                >
                                  +
                                </button>
                              </div>

                              {savingKey === entry.id && (
                                <small className="muted">
                                  Saving...
                                </small>
                              )}

                              <div className="planner-entry-actions">
                                {replacingId === entry.id ? (
                                  <div className="planner-replace-form">
                                    <select aria-label={`Replacement for ${entry.recipe.name}`}
                                      value={replacementRecipe}
                                      disabled={Boolean(savingKey)}
                                      onChange={(event) => setReplacementRecipe(event.target.value)}>
                                      <option value="">Select recipe...</option>
                                      {recipes.filter((recipe) => !cellEntries.some((item) => item.recipe.id === recipe.id)).map((recipe) => (
                                        <option key={recipe.id} value={recipe.id}>{recipe.name}</option>
                                      ))}
                                    </select>
                                    <button type="button" className="btn btn-primary"
                                      disabled={!replacementRecipe || Boolean(savingKey)}
                                      onClick={() => handleReplace(entry)}>Confirm</button>
                                    <button type="button" className="btn" disabled={Boolean(savingKey)}
                                      onClick={() => { setReplacingId(''); setReplacementRecipe('') }}>Cancel</button>
                                  </div>
                                ) : (
                                  <button type="button" className="btn planner-replace"
                                    disabled={Boolean(savingKey) || !recipes.some((recipe) => !cellEntries.some((item) => item.recipe.id === recipe.id))}
                                    onClick={() => { setReplacingId(entry.id); setReplacementRecipe('') }}>Replace</button>
                                )}
                                <button
                                  type="button"
                                  className="link-button planner-remove"
                                  disabled={Boolean(savingKey)}
                                  onClick={() => handleRemove(entry)}
                                >
                                  Remove
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}

                      {addingCell === key ? (
                        <div className="planner-add">
                          <select
                            aria-label={`Recipe for ${slot} on ${date}`}
                            value={selectedRecipe[key] ?? ''}
                            disabled={Boolean(savingKey)}
                            onChange={(event) =>
                              setSelectedRecipe((previous) => ({
                                ...previous,
                                [key]: event.target.value,
                              }))
                            }
                          >
                            <option value="">Add recipe...</option>
  
                            {recipes.map((recipe) => (
                              <option
                                key={recipe.id}
                                value={recipe.id}
                              >
                                {recipe.name}
                              </option>
                            ))}
                          </select>
  
                          <button
                            type="button"
                            className="btn btn-primary"
                            disabled={
                              !selectedRecipe[key] ||
                              Boolean(savingKey)
                            }
                            onClick={() =>
                              handleAddRecipe(date, slot)
                            }
                          >
                            Add
                          </button>
                          <button type="button" className="btn"
                            disabled={Boolean(savingKey)}
                            onClick={() => setAddingCell('')}>
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button type="button"
                          className={`planner-add-trigger${cellEntries.length ? ' has-meals' : ''}`}
                          aria-label={`Add recipe for ${slot} on ${date}`}
                          disabled={Boolean(savingKey) || recipes.length === 0}
                          onClick={() => setAddingCell(key)}>
                          + Add
                        </button>
                      )}
                    </div>
                  )
                })}
              </Fragment>
            ))}
          </div>

          <p className="muted">
            Click a planned meal to change its servings, replace it or remove it.
          </p>
        </>
      )}
    </>
  )
}
