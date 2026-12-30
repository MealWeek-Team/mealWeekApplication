import { useEffect, useState } from 'react'
import {
  getIngredientRequests,
  approveIngredientRequest,
  rejectIngredientRequest,
  type IngredientRequest,
} from '../api/ingredientRequests'

type Props = {
  onReviewed?: () => void
}

export default function IngredientRequests({ onReviewed }: Props) {
  const [requests, setRequests] = useState<IngredientRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function loadRequests() {
    setLoading(true)
    setError('')

    try {
      setRequests(await getIngredientRequests())
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load ingredient requests.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadRequests()
  }, [])

  async function reviewRequest(
    id: string,
    decision: 'approve' | 'reject'
  ) {
    if (busy) return

    setBusy(id)
    setError('')
    setSuccess('')

    try {
      const result = decision === 'approve'
        ? await approveIngredientRequest(id)
        : await rejectIngredientRequest(id)

      setRequests((current) =>
        current.map((request) =>
          request._id === id
            ? {
                ...request,
                status: result.request.status,
                reviewedAt: result.request.reviewedAt,
              }
            : request
        )
      )

      setSuccess(result.message)
      onReviewed?.()
      await loadRequests()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to review ingredient request.'
      )
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="card">
      <h2>Ingredient requests</h2>
      <p>Review missing ingredient requests from users.</p>

      <button
        type="button"
        className="btn"
        disabled={loading || busy !== null}
        onClick={() => void loadRequests()}
      >
        Refresh
      </button>

      {error && <p role="alert" className="error">{error}</p>}
      {success && <p role="status">{success}</p>}

      {loading ? (
        <p>Loading ingredient requests...</p>
      ) : requests.length === 0 ? (
        <p>No ingredient requests found.</p>
      ) : (
        requests.map((request) => (
          <div
            key={request._id}
            className="card"
            style={{ marginTop: 12 }}
          >
            <h3>{request.name}</h3>

            <p>Unit: {request.unit}</p>
            <p>Category: {request.category || 'Not specified'}</p>

            <p>
              Requested by:{' '}
              {typeof request.requestedBy === 'object'
                ? request.requestedBy?.name ||
                  request.requestedBy?.email ||
                  'Unknown user'
                : request.requestedBy || 'Unknown user'}
            </p>

            <p>
              Requested at:{' '}
              {new Date(request.createdAt).toLocaleString()}
            </p>

            <p>
              Status:{' '}
              <strong
                style={{
                  color: request.status === 'approved'
                    ? 'green'
                    : request.status === 'rejected'
                      ? 'red'
                      : '#b7791f',
                }}
              >
                {request.status.charAt(0).toUpperCase() +
                  request.status.slice(1)}
              </strong>
            </p>

            {request.reviewedAt && (
              <p>
                Reviewed at:{' '}
                {new Date(request.reviewedAt).toLocaleString()}
              </p>
            )}

            {request.status === 'pending' && (
              <div className="actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busy !== null || loading}
                  onClick={() =>
                    void reviewRequest(request._id, 'approve')
                  }
                >
                  Approve
                </button>

                <button
                  type="button"
                  className="btn"
                  disabled={busy !== null || loading}
                  onClick={() =>
                    void reviewRequest(request._id, 'reject')
                  }
                >
                  Reject
                </button>
              </div>
            )}
          </div>
        ))
      )}
    </section>
  )
}
