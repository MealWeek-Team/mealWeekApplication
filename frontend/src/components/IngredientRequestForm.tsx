import { useState } from 'react'
import { createIngredientRequest } from '../api/ingredientRequests'

export default function IngredientRequestForm() {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [unit, setUnit] = useState('')
  const [category, setCategory] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function submitRequest() {
    if (submitting) return

    setError('')
    setSuccess('')

    if (!name.trim() || !unit.trim()) {
      setError('Ingredient name and unit are required.')
      return
    }

    setSubmitting(true)

    try {
      await createIngredientRequest({
        name: name.trim(),
        unit: unit.trim().toLowerCase(),
        category: category.trim() || undefined,
      })

      setSuccess('Request submitted successfully. An administrator will review it.')
      setName('')
      setUnit('')
      setCategory('')
      setOpen(false)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to submit ingredient request.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <p>Can't find the ingredient you need?</p>

      <button
        type="button"
        className="btn"
        disabled={submitting}
        onClick={() => {
          setOpen(!open)
          setError('')
          setSuccess('')
        }}
      >
        {open ? 'Cancel request' : '+ Request missing ingredient'}
      </button>

      {open && (
        <div
          className="card"
          style={{ marginTop: 12 }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
              e.preventDefault()
              void submitRequest()
            }
          }}
        >
          <h3>Request missing ingredient</h3>

          <label className="field">
            Ingredient name *
            <input
              value={name}
              placeholder="e.g. Avocado"
              disabled={submitting}
              onChange={(e) => setName(e.target.value)}
            />
          </label>

          <label className="field">
            Unit *
            <input
              value={unit}
              placeholder="e.g. g, ml, piece"
              disabled={submitting}
              onChange={(e) => setUnit(e.target.value)}
            />
          </label>

          <label className="field">
            Category (optional)
            <input
              value={category}
              placeholder="e.g. Fruit"
              disabled={submitting}
              onChange={(e) => setCategory(e.target.value)}
            />
          </label>

          <button
            type="button"
            className="btn btn-primary"
            disabled={submitting}
            onClick={submitRequest}
          >
            {submitting ? 'Submitting...' : 'Submit request'}
          </button>
        </div>
      )}

      {error && <p role="alert" className="error">{error}</p>}
      {success && <p role="status">{success}</p>}
    </div>
  )
}
