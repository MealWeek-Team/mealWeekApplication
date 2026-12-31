
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { generateShoppingList, type ShoppingList, type ShoppingItem } from '../api/shoppingList'
import { formatWeekRange, fromIsoDate } from '../utils/week'
import { useAuth } from '../auth/useAuth'

type ListChanges = {
    checked: string[]
    removed: string[]
    extra: ShoppingItem[]
}

function ShoppingListEditor({ list, userId }: {
    list: ShoppingList
    userId: string
}) {
    const storageKey = `mealweek.shopping.${userId}.${list.weekStart}`

    const [changes, setChanges] = useState<ListChanges>(() => {
        try {
            const saved = localStorage.getItem(storageKey)
            if (saved) return JSON.parse(saved) as ListChanges
        } catch {
            // Start with an empty set of changes.
        }
        return { checked: [], removed: [], extra: [] }
    })

    const [name, setName] = useState('')
    const [quantity, setQuantity] = useState('')
    const [unit, setUnit] = useState('')
    const [formError, setFormError] = useState('')

    useEffect(() => {
        try {
            localStorage.setItem(storageKey, JSON.stringify(changes))
        } catch {
            // Changes remain available in the current session.
        }
    }, [changes, storageKey])

    const items = [...list.items, ...changes.extra].filter(
        (item) => !changes.removed.includes(item.ingredientId)
    )

    function toggleItem(id: string) {
        setChanges((previous) => ({
            ...previous,
            checked: previous.checked.includes(id)
                ? previous.checked.filter((item) => item !== id)
                : [...previous.checked, id],
        }))
    }

    function removeItem(id: string) {
        setChanges((previous) => ({
            ...previous,
            removed: [...previous.removed, id],
            checked: previous.checked.filter((item) => item !== id),
            extra: previous.extra.filter(
                (item) => item.ingredientId !== id
            ),
        }))
    }

    function addItem() {
        const amount = Number(quantity)

        if (
            !name.trim() ||
            !unit.trim() ||
            !quantity.trim() ||
            !Number.isFinite(amount) ||
            amount <= 0
        ) {
            setFormError('Enter a name, positive quantity and unit.')
            return
        }

         const newItem: ShoppingItem = {
           ingredientId: `extra-${crypto.randomUUID()}`,
           name: name.trim().charAt(0).toUpperCase() + name.trim().slice(1).toLowerCase(),
           quantity: amount,
           unit: unit.trim().toLowerCase(),
        } 

        setChanges((previous) => ({
            ...previous,
            extra: [...previous.extra, newItem],
        }))

        setName('')
        setQuantity('')
        setUnit('')
        setFormError('')
    }

    const checkedCount = items.filter(
        (item) => changes.checked.includes(item.ingredientId)
    ).length

    return (
        <div>
            <h1>Shopping list</h1>

            <p className="muted">
                Generated from the plan for{' '}
                {formatWeekRange(fromIsoDate(list.weekStart))}
            </p>

            <p className="muted">
                {checkedCount} of {items.length} items checked
            </p>

            {items.length === 0 ? (
                <p className="muted">Your shopping list is empty.</p>
            ) : (
                <ul className="recipe-list">
                    {items.map((item) => {
                        const checked = changes.checked.includes(
                            item.ingredientId
                        )

                        return (
                            <li
                                key={item.ingredientId}
                                className="card recipe-card"
                            >
                                <label style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '12px',
                                    flex: 1,
                                }}>
                                    <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() =>
                                            toggleItem(item.ingredientId)
                                        }
                                    />

                                    <span style={{
                                        textDecoration: checked
                                            ? 'line-through'
                                            : 'none',
                                        opacity: checked ? 0.6 : 1,
                                    }}>
                                        {item.name} — {item.quantity} {item.unit}
                                    </span>
                                </label>

                                <button
                                    type="button"
                                    className="btn btn-danger"
                                    aria-label={`Remove ${item.name}`}
                                    onClick={() =>
                                        removeItem(item.ingredientId)
                                    }
                                >
                                    Remove
                                </button>
                            </li>
                        )
                    })}
                </ul>
            )}

            <form
                className="card"
                style={{ marginTop: '20px' }}
                onSubmit={(event) => {
                    event.preventDefault()
                    addItem()
                }}
            >
                <h2>Add extra item</h2>

                <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                }}>
                    <label className="field">
                        Item name
                        <input
                            type="text"
                            placeholder="e.g. Bread"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            required
                        />
                    </label>

                    <label className="field">
                        Quantity
                        <input
                            type="number"
                            step="any"
                            placeholder="e.g. 2"
                            value={quantity}
                            onChange={(event) => setQuantity(event.target.value)}
                            required
                        />
                    </label>

                    <label className="field">
                        Unit
                        <input
                            type="text"
                            placeholder="e.g. pieces, g, ml"
                            value={unit}
                            onChange={(event) => setUnit(event.target.value)}
                            required
                        />
                    </label>

                    {formError && (
                        <p role="alert" className="error">
                            {formError}
                        </p>
                    )}

                    <button type="submit" className="btn btn-primary">
                        Add item
                    </button>
                </div>
            </form>
        </div>
    )
}

export default function ShoppingListPage() {
    const { user } = useAuth()
    const [searchParams] = useSearchParams()
    const weekStart = searchParams.get('weekStart')

    const [result, setResult] = useState<{
        weekStart: string
        userId: string
        list: ShoppingList | null
        error: string
    }>({
        weekStart: '',
        userId: '',
        list: null,
        error: '',
    })

    const userId = user?.id

    useEffect(() => {
        if (!weekStart || !userId) return

        let cancelled = false

        generateShoppingList(weekStart)
            .then((list) => {
                if (cancelled) return
                setResult({ weekStart, userId, list, error: '' })
            })
            .catch((err) => {
                if (cancelled) return
                setResult({
                    weekStart,
                    userId,
                    list: null,
                    error: err instanceof Error
                        ? err.message
                        : 'Failed to generate shopping list',
                })
            })

        return () => {
            cancelled = true
        }
    }, [weekStart, userId])

    if (!weekStart) {
        return <p>Open the Planner and click Generate shopping list</p>
    }

    if (!userId || result.weekStart !== weekStart || result.userId !== userId) {
        return <p>Loading...</p>
    }

    if (result.error) {
        return <p role="alert" className="error">{result.error}</p>
    }

    if (!result.list) return <p>Loading...</p>

    return (
        <ShoppingListEditor
            key={`${userId}-${weekStart}`}
            list={result.list}
            userId={userId}
        />
    )
}
