import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { SignInIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { ApiError } from '../lib/api'
import { useAuth } from '../auth/useAuth'
import LogoMark from './LogoMark'

// Wrapped in <GuestOnly> (App.tsx), which redirects as soon as login succeeds:
// to the page the user originally asked for (UAM-12), otherwise their dashboard.
function Login() {
  const { login } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    setFieldErrors({})

    const errors: Record<string, string> = {}
    if (!email.trim()) errors.email = 'Enter your e-mail address'
    if (!password) errors.password = 'Enter your password'
    if (Object.keys(errors).length) {
      setFieldErrors(errors)
      return
    }

    setSubmitting(true)
    try {
      await login(email.trim(), password)
    } catch (err) {
      if (err instanceof ApiError) {
        // 401 wrong credentials, 423 locked (UAM-7), 403 suspended, 429 rate-limited (SEC-7)
        setError(err.message)
        if (err.fields) setFieldErrors(err.fields)
      } else {
        setError('Could not reach the server. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit} noValidate>
        <div className="auth-header">
          <LogoMark size={48} />
          <h1>Log in</h1>
          <p>Welcome back to AlgoLens.</p>
        </div>
  
        {error && (
          <p className="form-error" role="alert">
            <WarningCircleIcon weight="fill" aria-hidden />
            <span>{error}</span>
          </p>
        )}
  
        <div className="field">
          <label htmlFor="login-email">E-mail</label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
          />
          {fieldErrors.email && <p id="login-email-error" className="field-error">{fieldErrors.email}</p>}
        </div>
  
        <div className="field">
          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
          />
          {fieldErrors.password && <p id="login-password-error" className="field-error">{fieldErrors.password}</p>}
        </div>
  
        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          <SignInIcon weight="bold" aria-hidden />
          <span className="btn-label">{submitting ? 'Logging in…' : 'Log in'}</span>
        </button>
  
        <p className="auth-footer">
          No account yet? <Link to="/signup">Sign up</Link>
        </p>
      </form>
    </div>
  )
}

export default Login
