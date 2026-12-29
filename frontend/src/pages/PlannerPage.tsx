import { Fragment, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  addDays,
  formatWeekRange,
  startOfWeek,
  toIsoDate,
  weekDays,
} from '../utils/week'
import { useAuth } from '../auth/useAuth'
import { copyMealPlanWeek, createMealPlan, deleteMealPlan, listMealPlans, updateMealPlanServings, type MealPlanEntry, type MealSlot } from '../api/mealPlans'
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

export default function PlannerPage() {
  const { user } = useAuth()
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()))
  const [entries, setEntries] = useState<MealPlanEntry[]>([])
  const [recipes, setRecipes] = useState<Recipe[]>([])
  const [selectedRecipe, setSelectedRecipe] = useState<Record<string, string>>({})
  const [plannedServings, setPlannedServings] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [savingKey, setSavingKey] = useState('')
  const [copying, setCopying] = useState(false)
  const [copyConfirmationOpen, setCopyConfirmationOpen] = useState(false)
  const [expandedEntryId, setExpandedEntryId] = useState('')
  const [error, setError] = useState('')
  const copyConfirmationRef = useRef<HTMLDialogElement>(null)
  const navigate = useNavigate()
  const days = weekDays(weekStart)
  const weekStartIso = toIsoDate(weekStart)
  const weekEndIso = toIsoDate(addDays(weekStart, 6))

  useEffect(() => {
    const dialog = copyConfirmationRef.current
    if (!dialog) return

    if (copyConfirmationOpen && !dialog.open) {
      dialog.showModal()
    } else if (!copyConfirmationOpen && dialog.open) {
      dialog.close()
    }
  }, [copyConfirmationOpen])

  useEffect(() => {
    if (!user) return

    let cancelled = false

    Promise.all([listMealPlans(weekStartIso, weekEndIso), listMyRecipes()])
      .then(([weekEntries, userRecipes]) => {
        if (cancelled) return
        setEntries(weekEntries)
        setRecipes(userRecipes)
        setPlannedServings(Object.fromEntries(
          weekEntries.map((entry) => [entry.id, String(entry.servings)]),
        ))
      })
      .catch((err) => {
        if (!cancelled) {
          setEntries([])
          setRecipes([])
          setError(err instanceof Error ? err.message : 'Failed to load the weekly plan.')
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
    setError('')
    setLoading(true)
    setWeekStart((previous) => addDays(previous, offset))
  }

  async function handleAddRecipe(date: string, slot: MealSlot) {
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
      setPlannedServings((previous) => ({ ...previous, [entry.id]: String(entry.servings) }))
      setSelectedRecipe((previous) => ({ ...previous, [key]: '' }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add recipe to the plan.')
    } finally {
      setSavingKey('')
    }
  }

  async function handleSaveServings(entry: MealPlanEntry) {
    const servings = Number(plannedServings[entry.id])
    if (!Number.isInteger(servings) || servings < 1) {
      setError('Planned servings must be a positive integer.')
      return false
    }

    setError('')
    setSavingKey(entry.id)
    try {
      const updated = await updateMealPlanServings(entry.id, servings)
      setEntries((previous) => previous.map((item) => item.id === updated.id ? updated : item))
      return true
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update servings.')
      return false
    } finally {
      setSavingKey('')
    }
  }

  async function handleRemove(entry: MealPlanEntry) {
    setError('')
    setSavingKey(entry.id)
    try {
      await deleteMealPlan(entry.id)
      setEntries((previous) => previous.filter((item) => item.id !== entry.id))
      setPlannedServings((previous) => {
        const next = { ...previous }
        delete next[entry.id]
        return next
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove recipe from the plan.')
    } finally {
      setSavingKey('')
    }
  }

  async function performCopyPreviousWeek(overwrite: boolean) {
    setError('')
    setCopying(true)

    try {
      const copiedEntries = await copyMealPlanWeek(
        toIsoDate(addDays(weekStart, -7)),
        weekStartIso,
        overwrite,
      )
      setEntries(copiedEntries)
      setPlannedServings(Object.fromEntries(
        copiedEntries.map((entry) => [entry.id, String(entry.servings)]),
      ))
      setExpandedEntryId('')
      setCopyConfirmationOpen(false)
    } catch (err) {
      setCopyConfirmationOpen(false)
      setError(err instanceof Error ? err.message : 'Failed to copy the previous week.')
    } finally {
      setCopying(false)
    }
  }

  function handleCopyPreviousWeek() {
    if (entries.length > 0) {
      setCopyConfirmationOpen(true)
      return
    }

    void performCopyPreviousWeek(false)
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Week plan</h1>
          <p className="muted">{formatWeekRange(weekStart)}</p>
        </div>
        <div className="actions">
          <button type="button" className="btn" disabled={copying} onClick={() => shiftWeek(-7)}>Previous</button>
          <button type="button" className="btn" disabled={copying} onClick={() => shiftWeek(7)}>Next</button>
          <button
            type="button"
            className="btn"
            disabled={loading || copying || savingKey !== ''}
            onClick={handleCopyPreviousWeek}
          >
            Copy previous week
          </button>
          <button type="button" className="btn btn-primary" onClick={handleGenerate}>Generate shopping list</button>
        </div>
      </div>

      {error && <p role="alert" className="error">{error}</p>}
      {recipes.length === 0 && !loading && (
        <p className="muted">Create a recipe before adding meals to your plan. <Link to="/recipes/new">Create recipe</Link></p>
      )}
      {loading ? (
        <p>Loading weekly plan...</p>
      ) : (
        <div className="card planner-grid">
          <div />
          {days.map((day) => (
            <div key={toIsoDate(day)} className="planner-day">
              {day.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' })}
            </div>
          ))}

          {SLOTS.map((slot) => (
            <Fragment key={slot}>
              <div className="planner-slot-label">{SLOT_LABELS[slot]}</div>
              {days.map((day) => {
                const date = toIsoDate(day)
                const key = cellKey(date, slot)
                const cellEntries = entries.filter((entry) => entry.date === date && entry.mealSlot === slot)

                return (
                  <div key={date} className="planner-cell">
                    {cellEntries.map((entry) => (
                      <div key={entry.id} className={`planner-entry${expandedEntryId === entry.id ? ' is-expanded' : ''}`}>
                        <button
                          type="button"
                          className="planner-entry-toggle"
                          aria-label={`Edit ${entry.recipe.name}, ${entry.servings} servings`}
                          aria-expanded={expandedEntryId === entry.id}
                          aria-controls={expandedEntryId === entry.id ? `planner-entry-details-${entry.id}` : undefined}
                          title={entry.recipe.name}
                          onClick={() => setExpandedEntryId((current) => current === entry.id ? '' : entry.id)}
                        >
                          <span>{entry.recipe.name}</span>
                          <span aria-hidden="true"> ×{entry.servings}</span>
                        </button>
                        {expandedEntryId === entry.id && (
                          <div id={`planner-entry-details-${entry.id}`} className="planner-entry-details">
                            <label className="planner-servings">
                              Servings
                              <input
                                type="number"
                                min="1"
                                step="1"
                                value={plannedServings[entry.id] ?? String(entry.servings)}
                                onChange={(event) => setPlannedServings((previous) => ({
                                  ...previous,
                                  [entry.id]: event.target.value,
                                }))}
                              />
                            </label>
                            <div className="planner-entry-actions">
                              <button
                                type="button"
                                className="link-button"
                                disabled={savingKey === entry.id}
                                onClick={async () => {
                                  if (await handleSaveServings(entry)) setExpandedEntryId('')
                                }}
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                className="link-button"
                                disabled={savingKey === entry.id}
                                onClick={() => handleRemove(entry)}
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}

                    <div className="planner-add">
                      <select
                        aria-label={`Recipe for ${slot} on ${date}`}
                        value={selectedRecipe[key] ?? ''}
                        onChange={(event) => setSelectedRecipe((previous) => ({
                          ...previous,
                          [key]: event.target.value,
                        }))}
                      >
                        <option value="">Add recipe...</option>
                        {recipes.map((recipe) => (
                          <option key={recipe.id} value={recipe.id}>{recipe.name}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn"
                        disabled={!selectedRecipe[key] || savingKey === key}
                        onClick={() => handleAddRecipe(date, slot)}
                      >
                        Add
                      </button>
                    </div>
                  </div>
                )
              })}
            </Fragment>
          ))}
        </div>
      )}
      <dialog
        ref={copyConfirmationRef}
        className="confirmation-dialog"
        aria-labelledby="copy-week-title"
        aria-describedby="copy-week-description"
        onCancel={(event) => {
          event.preventDefault()
          if (!copying) setCopyConfirmationOpen(false)
        }}
      >
        <h2 id="copy-week-title">Replace this week&apos;s plan?</h2>
        <p id="copy-week-description">
          This week already contains meals. Copying the previous week will replace all of them. Apply?
        </p>
        <div className="actions">
          <button
            type="button"
            className="btn"
            disabled={copying}
            onClick={() => setCopyConfirmationOpen(false)}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={copying}
            onClick={() => void performCopyPreviousWeek(true)}
          >
            {copying ? 'Applying...' : 'Apply'}
          </button>
        </div>
      </dialog>
    </>
  )
}
