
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
  const [mergeSource, setMergeSource] = useState('')
  const [mergeTarget, setMergeTarget] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    getIngredientCatalog()
      .then(setIngredients)
      .catch((err) => {
        setError(
          err instanceof Error
            ? err.message
            : 'Failed to load ingredients.'
        )
      })
      .finally(() => setLoading(false))
  }, [])

  async function performAction(
    action: () => Promise<unknown>,
    message: string
  ) {
    setBusy(true)
    setError('')
    setSuccess('')

    try {
      await action()
      setSuccess(message)

      try {
        const updated = await getIngredientCatalog()
        setIngredients(updated)
      } catch {
        setError('Changes saved, but the catalog could not be refreshed. Reload the page.')
      }

      return true
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Operation failed.'
      )
      return false
    } finally {
      setBusy(false)
    }
  }

  async function handleAdd() {
    if (!name.trim() || !unit.trim()) {
      setSuccess('')
      setError('Ingredient name and unit are required.')
      return
    }

    const completed = await performAction(
      () => createIngredient({
        name: name.trim(),
        unit: unit.trim(),
        category: category.trim() || undefined
      }),
      'Ingredient added successfully.'
    )

    if (completed) {
      setName('')
      setUnit('')
      setCategory('')
    }
  }

  async function handleRename(ingredient: Ingredient) {
    const newName = window.prompt(
      'Enter the new ingredient name:',
      ingredient.name
    )

    if (newName === null) return

    if (!newName.trim()) {
      setSuccess('')
      setError('Ingredient name cannot be empty.')
      return
    }

    await performAction(
      () => renameIngredient(
        ingredient.id,
        newName.trim()
      ),
      'Ingredient renamed successfully.'
    )
  }

  async function handleDelete(ingredient: Ingredient) {
    if (!window.confirm(
      `Remove "${ingredient.name}" from the catalog?`
    )) return

    await performAction(
      () => deleteIngredient(ingredient.id),
      'Ingredient removed successfully.'
    )
  }

  async function handleMerge() {
    const source = ingredients.find(
      (item) => item.id === mergeSource
    )

    const target = ingredients.find(
      (item) => item.id === mergeTarget
    )

    if (!source || !target || source.id === target.id) {
      setSuccess('')
      setError('Select two different ingredients.')
      return
    }

    if (
      source.unit.trim().toLowerCase() !==
      target.unit.trim().toLowerCase()
    ) {
      setSuccess('')
      setError('Ingredients must have the same unit.')
      return
    }

    if (!window.confirm(
      `Merge "${source.name}" into "${target.name}"? ` +
      'Recipe references will be updated and the source ingredient removed.'
    )) return

    const completed = await performAction(
      () => mergeIngredient(source.id, target.id),
      'Ingredients merged successfully.'
    )

    if (completed) {
      setMergeSource('')
      setMergeTarget('')
    }
  }

  const sourceIngredient = ingredients.find(
    (item) => item.id === mergeSource
  )

  const mergeTargets = ingredients.filter(
    (item) =>
      sourceIngredient &&
      item.id !== sourceIngredient.id &&
      item.unit.trim().toLowerCase() ===
        sourceIngredient.unit.trim().toLowerCase()
  )

  const filteredIngredients = ingredients.filter(
    (ingredient) =>
      ingredient.name.toLowerCase().includes(
        search.trim().toLowerCase()
      )
  )

    if (loading) return <div>Loading ingredients...</div>

  return (
    <div className="admin-page">
      <header className="admin-header">
        <div>
          <h1>Ingredient catalog</h1>
          <p className="muted">Administrator view</p>
        </div>

        <button
          className="btn btn-primary"
          type="button"
          onClick={() => {
            document.getElementById('ingredient-name')?.focus()
          }}
          disabled={busy}
        >
          + Add ingredient
        </button>
      </header>

      {error && (
        <p role="alert" className="error admin-message">
          {error}
        </p>
      )}

      {success && (
        <p role="status" className="admin-success">
          {success}
        </p>
      )}

      <div className="admin-layout">
        <section className="card admin-catalog">
          <div className="admin-catalog-header">
            <h2>All ingredients</h2>

            <input
              type="search"
              aria-label="Search ingredients"
              placeholder="Search ingredients..."
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />
          </div>

          {filteredIngredients.length === 0 ? (
            <p className="muted admin-empty">
              No ingredients found.
            </p>
          ) : (
            <div className="admin-table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Ingredient</th>
                    <th>Category</th>
                    <th>Standard unit</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredIngredients.map((ingredient) => (
                    <tr key={ingredient.id}>
                      <td className="admin-ingredient-name">
                        <h2>{ingredient.name}</h2>
                      </td>

                      <td>{ingredient.category || '—'}</td>

                      <td>{ingredient.unit}</td>

                      <td>
                        <div className="admin-row-actions">
                          <button
                            type="button"
                            className="btn"
                            disabled={busy}
                            onClick={() =>
                              handleRename(ingredient)
                            }
                          >
                            Rename
                          </button>

                          <button
                            type="button"
                            className="btn"
                            disabled={busy}
                            onClick={() => {
                              setMergeSource(ingredient.id)
                              setMergeTarget('')
                              document
                                .getElementById('merge-source')
                                ?.focus()
                            }}
                          >
                            Merge
                          </button>

                          <button
                            type="button"
                            className="btn btn-danger"
                            disabled={busy}
                            onClick={() =>
                              handleDelete(ingredient)
                            }
                          >
                            Remove
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="admin-note">
            Ingredients used in recipes cannot be removed.
            Rename or merge them instead. Merge works only
            between ingredients with the same standard unit
            and updates every recipe that uses them.
          </div>
        </section>

        <aside className="admin-sidebar">
          <section className="card">
            <h2>Add ingredient</h2>

            <form
              className="admin-form"
              onSubmit={(event) => {
                event.preventDefault()
                void handleAdd()
              }}
            >
              <label>
                Ingredient name
                <input
                  id="ingredient-name"
                  value={name}
                  onChange={(event) =>
                    setName(event.target.value)
                  }
                  placeholder="e.g. Tomato"
                  required
                  disabled={busy}
                />
              </label>

              <label>
                Unit
                <input
                  value={unit}
                  onChange={(event) =>
                    setUnit(event.target.value)
                  }
                  placeholder="e.g. g, ml, pcs"
                  required
                  disabled={busy}
                />
              </label>

              <label>
                Category (optional)
                <input
                  value={category}
                  onChange={(event) =>
                    setCategory(event.target.value)
                  }
                  placeholder="e.g. Vegetables"
                  disabled={busy}
                />
              </label>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={busy}
              >
                Add ingredient
              </button>
            </form>
          </section>

          <section className="card">
            <h2>Merge ingredients</h2>

            <p className="muted admin-description">
              Combine duplicate ingredients while
              preserving their recipe references.
            </p>

            <div className="admin-form">
              <label>
                Ingredient to merge
                <select
                  id="merge-source"
                  value={mergeSource}
                  disabled={busy}
                  onChange={(event) => {
                    setMergeSource(event.target.value)
                    setMergeTarget('')
                  }}
                >
                  <option value="">
                    Select ingredient
                  </option>

                  {ingredients.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} ({item.unit})
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Ingredient to keep
                <select
                  value={mergeTarget}
                  disabled={busy || !mergeSource}
                  onChange={(event) =>
                    setMergeTarget(event.target.value)
                  }
                >
                  <option value="">Select target</option>

                  {mergeTargets.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} ({item.unit})
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                className="btn btn-primary"
                disabled={
                  busy || !mergeSource || !mergeTarget
                }
                onClick={handleMerge}
              >
                Merge ingredients
              </button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}