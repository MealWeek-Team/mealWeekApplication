import { useEffect, useState } from 'react'
import {
  getAuditLogs,
  type AuditLog as AuditLogEntry,
  type AuditAction
} from '../api/auditLogs'

const actionLabels: Record<AuditAction, string> = {
  ingredient_created: 'Ingredient added',
  ingredient_updated: 'Ingredient updated',
  ingredient_merged: 'Ingredients merged',
  ingredient_deleted: 'Ingredient removed',
  request_approved: 'Request approved',
  request_rejected: 'Request rejected'
}

export default function AuditLog({
  refreshKey = 0
}: {
  refreshKey?: number
}) {
  const [logs, setLogs] = useState<AuditLogEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let active = true

    async function loadLogs() {
      setLoading(true)
      setError('')

      try {
        const data = await getAuditLogs()
        if (active) setLogs(data)
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load audit logs.'
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadLogs()

    return () => {
      active = false
    }
  }, [refreshKey, refresh])

  return (
    <section
      className="card"
      style={{ marginBottom: '20px' }}
    >
      <h2>Audit log</h2>

      <p className="muted">
        History of ingredient catalog changes
        and request decisions.
      </p>

      <button
        type="button"
        className="btn"
        disabled={loading}
        onClick={() => setRefresh(value => value + 1)}
      >
        Refresh
      </button>

      {loading ? (
        <p>Loading audit logs...</p>
      ) : error ? (
        <p role="alert" className="error">
          {error}
        </p>
      ) : logs.length === 0 ? (
        <p className="muted">
          No audit logs found.
        </p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{
            width: '100%',
            borderCollapse: 'collapse',
            marginTop: '16px',
            textAlign: 'left'
          }}>
            <thead>
              <tr>
                <th style={{ padding: '12px' }}>User</th>
                <th style={{ padding: '12px' }}>Action</th>
                <th style={{ padding: '12px' }}>Date and time</th>
              </tr>
            </thead>

            <tbody>
              {logs.map(log => (
                <tr
                  key={log._id}
                  style={{
                    borderTop: '1px solid #ddd'
                  }}
                >
                  <td style={{ padding: '12px' }}>
                    {log.user?.name ||
                      log.user?.email ||
                      'Unknown user'}

                    {log.user?.name && log.user?.email && (
                      <div className="muted">
                        {log.user.email}
                      </div>
                    )}
                  </td>

                  <td style={{ padding: '12px' }}>
                    {actionLabels[log.action] || log.action}
                  </td>

                  <td style={{ padding: '12px' }}>
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}