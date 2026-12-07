import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { EnvelopeSimpleIcon, KeyIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { ApiError, forgotPassword } from '../lib/api'

// UAM-8: request a reset link. The backend answers the same way whether or not the account
// exists. Accounts created with Google use this to set their first password.
function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!email.trim()) {
      setError('Enter your e-mail address')
      return
    }
    setError('')
    setSubmitting(true)
    try {
      setSent((await forgotPassword(email.trim())).message)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the server. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (sent) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-header">
            <EnvelopeSimpleIcon className="auth-icon" aria-hidden />
            <h1>Check your e-mail</h1>
            <p role="status">{sent}</p>
          </div>
          <p className="auth-note">The link is valid for 30 minutes and works once.</p>
          <Link to="/login" className="btn btn-primary btn-block">
            <span className="btn-label">Back to log in</span>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit} noValidate>
        <div className="auth-header">
          <KeyIcon className="auth-icon" aria-hidden />
          <h1>Forgot your password?</h1>
          <p>Enter your e-mail and we'll send you a link to choose a new one.</p>
        </div>

        {error && (
          <p className="form-error" role="alert">
            <WarningCircleIcon weight="fill" aria-hidden />
            <span>{error}</span>
          </p>
        )}

        <div className="field">
          <label htmlFor="forgot-email">E-mail</label>
          <input
            id="forgot-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(error)}
          />
        </div>

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          <span className="btn-label">{submitting ? 'Sending…' : 'Send reset link'}</span>
        </button>

        <p className="auth-footer">
          Remembered it? <Link to="/login">Log in</Link>
        </p>
      </form>
    </div>
  )
}

export default ForgotPassword
