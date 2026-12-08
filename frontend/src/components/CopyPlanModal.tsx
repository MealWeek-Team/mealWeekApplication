import { useEffect, useState } from 'react'
import {
  listMealPlans,
  createMealPlan,
  type MealPlanEntry,
} from '../api/mealPlans'
import {
  addDays,
  fromIsoDate,
  toIsoDate,
  formatWeekRange,
} from '../utils/week'

type Props = {
  weekStart: Date
  entries: MealPlanEntry[]
  onClose: () => void
  onCopied: (entries: MealPlanEntry[]) => void
}

export default function CopyPlanModal({
  weekStart,
  entries,
  onClose,
  onCopied,
}: Props) {
  const [offset, setOffset] = useState(7)
  const [meals, setMeals] = useState<MealPlanEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [copying, setCopying] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState<MealPlanEntry[]>([])

  const destination = toIsoDate(weekStart)
  const source = toIsoDate(addDays(weekStart, -offset))

  useEffect(() => {
    let cancelled = false

    listMealPlans(
      source,
      toIsoDate(addDays(fromIsoDate(source), 6))
    )
      .then((result) => {
        if (!cancelled) setMeals(result)
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load previous plan.'
          )
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [source])

  const candidates = meals
    .map((meal) => ({
      ...meal,
      date: toIsoDate(
        addDays(fromIsoDate(meal.date), offset)
      ),
    }))
    .filter((meal) =>
      Number.isInteger(meal.servings) &&
      meal.servings >= 1 &&
      ![...entries, ...copied].some(
        (existing) =>
          existing.date === meal.date &&
          existing.mealSlot === meal.mealSlot &&
          existing.recipe.id === meal.recipe.id
      )
    )

  async function handleCopy() {
    if (copying || loading || !candidates.length) return

    setCopying(true)
    setError('')

    const created: MealPlanEntry[] = []
    let failed = 0

    for (const meal of candidates) {
      try {
        const result = await createMealPlan({
          date: meal.date,
          mealSlot: meal.mealSlot,
          recipe: meal.recipe.id,
          servings: meal.servings,
        })

        created.push(result)
      } catch {
        failed++
      }
    }

    setCopied((previous) => [...previous, ...created])
    onCopied(created)
    setCopying(false)

    if (failed > 0) {
      setError(
        `${created.length} meals copied. ` +
        `${failed} could not be copied. ` +
        'You can retry the remaining meals.'
      )
    } else {
      onClose()
    }
  }

  return (
    <div className="meal-modal-overlay">
      <section
        className="meal-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="copy-plan-title"
      >
        <h2 id="copy-plan-title">
          Copy a previous plan
        </h2>

        <p className="muted">
          Into the week of{' '}
          {formatWeekRange(fromIsoDate(destination))}
        </p>

        <h3>Choose a week</h3>

        <div className="copy-week-options">
          {[7, 14, 21].map((days) => (
            <label
              key={days}
              className={`copy-week-option ${
                offset === days ? 'selected' : ''
              }`}
            >
              <input
                type="radio"
                name="previous-week"
                checked={offset === days}
                disabled={copying}
                onChange={() => {
                  setMeals([])
                  setError('')
                  setLoading(true)
                  setOffset(days)
                }}
              />

              <span>
                {formatWeekRange(
                  addDays(weekStart, -days)
                )}
              </span>

              {days === 7 && (
                <small className="muted">
                  Last week
                </small>
              )}
            </label>
          ))}
        </div>

        <div className="copy-meals-preview">
          <h3>Meals that will be copied</h3>

          {loading ? (
            <p className="muted">Loading meals...</p>
          ) : candidates.length === 0 ? (
            <p className="muted">
              No meals available to copy.
            </p>
          ) : (
            candidates.map((meal) => (
              <div
                key={meal.id}
                className="copy-meal-row"
              >
                <span className="muted">
                  {fromIsoDate(meal.date)
                    .toLocaleDateString('en-GB', {
                      weekday: 'short',
                    })}
                  {' · '}
                  {meal.mealSlot}
                </span>

                <span>{meal.recipe.name}</span>

                <span className="muted">
                  {meal.servings}{' '}
                  {meal.servings === 1
                    ? 'serving'
                    : 'servings'}
                </span>
              </div>
            ))
          )}

          {!loading &&
            meals.length > candidates.length && (
              <p className="muted">
                Existing duplicates and invalid meals
                will not be copied.
              </p>
            )}
        </div>

        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}

        <div className="meal-modal-note">
          The original plan stays unchanged.
          You can edit the copy afterwards.
        </div>

        <div className="meal-modal-actions">
          <button
            type="button"
            className="btn"
            disabled={copying}
            onClick={onClose}
          >
            Cancel
          </button>

          <button
            type="button"
            className="btn btn-primary"
            disabled={
              loading ||
              copying ||
              candidates.length === 0
            }
            onClick={handleCopy}
          >
            {copying
              ? 'Copying...'
              : `Copy ${candidates.length} ${
                  candidates.length === 1
                    ? 'meal'
                    : 'meals'
                }`}
          </button>
        </div>
      </section>
    </div>
  )
}