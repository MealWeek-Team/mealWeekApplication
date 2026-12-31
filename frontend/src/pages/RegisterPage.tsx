import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'

export default function RegisterPage() {
  const { registerWithPassword } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')

    try {
      const user = await registerWithPassword(name, email, password)
      navigate(user.role === 'admin' ? '/admin' : '/recipes')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page">
      <div className="card form login-card">
        <h1>Create your MealWeek account</h1>
        <form className="login-form" onSubmit={handleRegister}>
          <label>
            Name
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete="name"
              maxLength={100}
              required
              disabled={busy}
            />
          </label>
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              maxLength={254}
              required
              disabled={busy}
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
              disabled={busy}
            />
          </label>
          <p className="muted auth-help">Use at least 8 characters.</p>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Creating account...' : 'Create account'}
          </button>
        </form>
        {error && <p role="alert" className="error">{error}</p>}
        <p className="muted">Already have an account? <Link to="/login">Sign in</Link></p>
      </div>
    </div>
  )
}
