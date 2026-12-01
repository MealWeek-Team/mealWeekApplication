import { useEffect, useState } from 'react'
import {
    getIngredientCatalog,
    createIngredient,
    renameIngredient,
    mergeIngredient,
    deleteIngredient,
    type Ingredient
} from '../api/ingredients'

export default function AdminPage() {
    const [ingredients, setIngredients] = useState<Ingredient[]>([])
    const [name, setName] = useState('')
    const [unit, setUnit] = useState('')
    const [category, setCategory] = useState('')
    const [search, setSearch] = useState('')
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')
    const [loading, setLoading] = useState(true)
    const [busy, setBusy] = useState(false)
    const [mergeSource, setMergeSource] = useState<Ingredient | null>(null)
    const [targetId, setTargetId] = useState('')

    async function loadIngredients() {
        setLoading(true)
        try {
            const data = await getIngredientCatalog()
            setIngredients(data)
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to load ingredients.')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        void loadIngredients()
    }, [])

    async function runAction(action: () => Promise<unknown>, message: string) {
        setError('')
        setSuccess('')
        setBusy(true)
        try {
            await action()
            setSuccess(message)
            await loadIngredients()
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Operation failed.')
        } finally {
            setBusy(false)
        }
    }

    async function handleAdd() {
        if (!name.trim() || !unit.trim()) {
            setError('Ingredient name and unit are required.')
            return
        }
        await runAction(async () => {
            await createIngredient(name.trim(), unit.trim(), category.trim() || undefined)
            setName('')
            setUnit('')
            setCategory('')
        }, 'Ingredient added successfully.')
    }

    async function handleRename(ingredient: Ingredient) {
        const newName = window.prompt('Enter a new ingredient name:', ingredient.name)
        if (!newName?.trim()) return
        await runAction(
            () => renameIngredient(ingredient.id, newName.trim()),
            'Ingredient renamed successfully.'
        )
    }

    async function handleDelete(ingredient: Ingredient) {
        if (!window.confirm(`Delete "${ingredient.name}"?`)) return
        await runAction(
            () => deleteIngredient(ingredient.id),
            'Ingredient deleted successfully.'
        )
    }

    async function handleMerge() {
        if (!mergeSource || !targetId) return
        const target = ingredients.find(i => i.id === targetId)
        if (!target) return
        if (!window.confirm(
            `Merge "${mergeSource.name}" into "${target.name}"? Existing recipe references will be updated.`
        )) return
        await runAction(async () => {
            await mergeIngredient(mergeSource.id, targetId)
            setMergeSource(null)
            setTargetId('')
        }, 'Ingredients merged successfully.')
    }

    const filteredIngredients = ingredients.filter(ingredient =>
        ingredient.name.toLowerCase().includes(search.trim().toLowerCase())
    )

    return (
        <>
            <div className="page-header">
                <h1>Ingredient catalog</h1>
            </div>
            {error && <p role="alert" className="error">{error}</p>}
            {success && <p role="status" style={{ color: 'green' }}>{success}</p>}

            <section className="card">
                <h2>Add ingredient</h2>
                <form className="form" onSubmit={event => {
                    event.preventDefault()
                    void handleAdd()
                }}>
                    <label className="field">
                        Ingredient name
                        <input value={name} onChange={e => setName(e.target.value)}
                            placeholder="e.g. Tomato" required />
                    </label>
                    <label className="field">
                        Unit
                        <input value={unit} onChange={e => setUnit(e.target.value)}
                            placeholder="e.g. g" required />
                    </label>
                    <label className="field">
                        Category (optional)
                        <input value={category} onChange={e => setCategory(e.target.value)}
                            placeholder="e.g. Vegetables" />
                    </label>
                    <button type="submit" className="btn btn-primary" disabled={busy || loading}>
                        + Add ingredient
                    </button>
                </form>
            </section>

            <section style={{ marginTop: '24px' }}>
                <h2>Manage ingredients</h2>
                <input
                    style={{
                        width: '100%',
                        boxSizing: 'border-box',
                        padding: '10px',
                        border: '1px solid var(--border)',
                        borderRadius: '6px',
                        font: 'inherit'
                    }}
                    aria-label="Search ingredients"
                    placeholder="Search ingredients..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                />
                <p className="muted">
                    Ingredients used in recipes cannot be deleted. Rename or merge them instead.
                </p>
                {loading ? (
                    <p>Loading ingredients...</p>
                ) : filteredIngredients.length === 0 ? (
                    <p className="muted">No ingredients to display.</p>
                ) : (
                    <ul className="recipe-list">
                        {filteredIngredients.map(ingredient => (
                            <li key={ingredient.id} className="card recipe-card">
                                <div>
                                    <h2>{ingredient.name}</h2>
                                    <p className="muted">
                                        {ingredient.unit}
                                        {ingredient.category && ` · ${ingredient.category}`}
                                    </p>
                                </div>
                                <div className="actions">
                                    <button className="btn" disabled={busy}
                                        onClick={() => handleRename(ingredient)}>Rename</button>
                                    <button className="btn" disabled={busy} onClick={() => {
                                        setMergeSource(ingredient)
                                        setTargetId('')
                                    }}>Merge</button>
                                    <button className="btn btn-danger" disabled={busy}
                                        onClick={() => handleDelete(ingredient)}>Delete</button>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            {mergeSource && (
                <section className="card" style={{ marginTop: '24px' }}>
                    <h2>Merge {mergeSource.name}</h2>
                    <p>Select the ingredient you want to keep.</p>
                    <label className="field">
                        Target ingredient
                        <select value={targetId} onChange={e => setTargetId(e.target.value)}>
                            <option value="">Select ingredient</option>
                            {ingredients.filter(i =>
                                i.id !== mergeSource.id &&
                                i.unit.trim().toLowerCase() === mergeSource.unit.trim().toLowerCase()
                            ).map(i => (
                                <option key={i.id} value={i.id}>{i.name}</option>
                            ))}
                        </select>
                    </label>
                    <p className="muted">Only ingredients with matching units can be merged.</p>
                    <button className="btn btn-primary" disabled={!targetId || busy}
                        onClick={handleMerge}>Confirm merge</button>
                    <button className="btn" disabled={busy} onClick={() => {
                        setMergeSource(null)
                        setTargetId('')
                    }}>Cancel</button>
                </section>
            )}
        </>
    )
}
