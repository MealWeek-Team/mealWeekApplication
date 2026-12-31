import { useState, type FormEvent } from "react"
import { Link, useNavigate } from 'react-router-dom'
import { GoogleLogin } from '@react-oauth/google';
import { useAuth } from '../auth/useAuth.ts'


export default function LoginPage() {
    const { loginWithGoogle, loginWithPassword } = useAuth();
    const navigate = useNavigate();
    const [error, setError] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [busy, setBusy] = useState(false);

    async function handleLocalLogin(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError('');
        setBusy(true);

        try {
            const user = await loginWithPassword(email, password);
            navigate(user.role === 'admin' ? '/admin' : '/recipes');
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Sign-in failed');
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="page">
            <div className="card form login-card">
                <h1>Sign in to MealWeek</h1>

                <form className="login-form" onSubmit={handleLocalLogin}>
                    <label>
                        Email
                        <input
                            type="email"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            autoComplete="username"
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
                            autoComplete="current-password"
                            required
                            disabled={busy}
                        />
                    </label>
                    <button type="submit" className="btn btn-primary" disabled={busy}>
                        {busy ? 'Signing in...' : 'Sign in with email'}
                    </button>
                </form>

                <p className="muted">Or continue with Google</p>
                <GoogleLogin
                    onSuccess={async (res) => {
                        if (!res.credential) return;
                        setError('');
                        try {
                            await loginWithGoogle(res.credential);
                            navigate('/recipes');
                        } catch (err) {
                            setError(err instanceof Error ? err.message : 'Google sign-in failed');
                        }
                    }}
                    onError={() => setError('Google sign-in popup closed or failed')}
                />

                {error && <p role="alert" className="error">{error}</p>}
                <p className="muted">New to MealWeek? <Link to="/register">Create an account</Link></p>
            </div>
        </div>
    );
}