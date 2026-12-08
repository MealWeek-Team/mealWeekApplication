import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  generateShoppingList,
  type ShoppingList,
} from '../api/shoppingList'
import { formatWeekRange, fromIsoDate } from '../utils/week'

type ListItem = {
  id: string
  name: string
  quantity?: number
  unit?: string
  checked: boolean
  extra: boolean
}

export default function ShoppingListPage() {
  const [searchParams] = useSearchParams()
  const weekStart = searchParams.get('weekStart')

  const [result, setResult] = useState<{
    weekStart: string
    list: ShoppingList | null
    error: string
  }>({ weekStart: '', list: null, error: '' })

  const [items, setItems] = useState<ListItem[]>([])
  const [extraName, setExtraName] = useState('')

  useEffect(() => {
    if (!weekStart) return

    let cancelled = false

    generateShoppingList(weekStart)
      .then((list) => {
        if (cancelled) return

        setItems(
          list.items.map((item) => ({
            id: item.ingredientId,
            name: item.name,
            quantity: item.quantity,
            unit: item.unit,
            checked: false,
            extra: false,
          }))
        )

        setExtraName('')
        setResult({ weekStart, list, error: '' })
      })
      .catch((err) => {
        if (cancelled) return

        setResult({
          weekStart,
          list: null,
          error:
            err instanceof Error
              ? err.message
              : 'Failed to generate shopping list',
        })
      })

    return () => {
      cancelled = true
    }
  }, [weekStart])

  function toggleItem(id: string) {
    setItems((previous) =>
      previous.map((item) =>
        item.id === id
          ? { ...item, checked: !item.checked }
          : item
      )
    )
  }

  function removeItem(id: string) {
    setItems((previous) =>
      previous.filter((item) => item.id !== id)
    )
  }

  function addExtraItem() {
    const name = extraName.trim()

    if (!name) return

    const newItem: ListItem = {
      id: `extra-${crypto.randomUUID()}`,
      name,
      checked: false,
      extra: true,
    }

    setItems((previous) => [...previous, newItem])
    setExtraName('')
  }

  if (!weekStart) {
    return <p>Open the Planner and click Generate shopping list.</p>
  }

  if (result.weekStart !== weekStart) {
    return <p>Loading...</p>
  }

  if (result.error) {
    return (
      <p role="alert" className="error">
        {result.error}
      </p>
    )
  }

  if (!result.list) return <p>Loading...</p>

  const checkedCount = items.filter(
    (item) => item.checked
  ).length

  const progress = items.length
    ? Math.round((checkedCount / items.length) * 100)
    : 0

  return (
    <div className="shopping-page">
      <header className="shopping-header">
        <h1>Shopping list</h1>

        <p className="muted">
          Generated from the plan for{' '}
          {formatWeekRange(
            fromIsoDate(result.list.weekStart)
          )}
        </p>
      </header>

      <div className="shopping-layout">
        <section className="card shopping-items">
          {items.length === 0 ? (
            <p className="muted shopping-empty">
              Your shopping list is empty.
            </p>
          ) : (
            <ul className="shopping-list">
              {items.map((item) => (
                <li
                  key={item.id}
                  className={`shopping-row${
                    item.checked ? ' is-checked' : ''
                  }`}
                >
                  <label className="shopping-item-label">
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={() => toggleItem(item.id)}
                    />

                    <span className="shopping-item-name">
                      {item.name}
                    </span>
                  </label>

                  {item.extra ? (
                    <span className="tag">Extra</span>
                  ) : (
                    <span className="shopping-quantity">
                      {item.quantity} {item.unit}
                    </span>
                  )}

                  <button
                    type="button"
                    className="shopping-delete"
                    aria-label={`Remove ${item.name}`}
                    title={`Remove ${item.name}`}
                    onClick={() => removeItem(item.id)}
                  >
                    <svg
                      width="17"
                      height="17"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M3 6h18" />
                      <path d="M8 6V4h8v2" />
                      <path d="M5 6l1 14h12l1-14" />
                      <path d="M10 10v6M14 10v6" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="shopping-sidebar">
          <section className="card shopping-progress-card">
            <h2>Progress</h2>

            <p className="muted" aria-live="polite">
              {checkedCount} of {items.length} items checked
            </p>

            <div
              className="shopping-progress"
              role="progressbar"
              aria-label="Shopping progress"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="shopping-progress-fill"
                style={{ width: `${progress}%` }}
              />
            </div>
          </section>

          <section className="card shopping-extra-card">
            <h2>Add extra item</h2>

            <form
              className="shopping-extra-form"
              onSubmit={(event) => {
                event.preventDefault()
                addExtraItem()
              }}
            >
              <label htmlFor="extra-item">
                Item name
              </label>

              <input
                id="extra-item"
                placeholder="e.g. rice"
                value={extraName}
                onChange={(event) =>
                  setExtraName(event.target.value)
                }
              />

              <button
                type="submit"
                className="btn btn-primary"
                disabled={!extraName.trim()}
              >
                Add to list
              </button>
            </form>
          </section>
        </aside>
      </div>

      <p className="muted shopping-note">
        Shopping checklist changes are temporary and reset
        when the page is refreshed.
      </p>
    </div>
  )
}