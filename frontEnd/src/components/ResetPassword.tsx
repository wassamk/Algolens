import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { CheckCircleIcon, KeyIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { ApiError, resetPassword } from '../lib/api'

// Opened from the reset e-mail: /reset-password?token=... (UAM-8). On success the backend
// signs the account out everywhere, so the user logs in again with the new password.
function ResetPassword() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState(token ? '' : 'This reset link is missing its token.')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [done, setDone] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    const errors: Record<string, string> = {}
    if (!password) errors.password = 'Enter a new password'
    else if (password !== confirm) errors.confirm = 'Passwords do not match'
    setFieldErrors(errors)
    if (Object.keys(errors).length) return

    setSubmitting(true)
    try {
      setDone((await resetPassword(token, password)).message)
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
        if (err.fields?.password) setFieldErrors({ password: err.fields.password })
      } else {
        setError('Could not reach the server. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (done) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-header">
            <CheckCircleIcon className="auth-icon" aria-hidden />
            <h1>Password updated</h1>
            <p role="status">{done}</p>
          </div>
          <Link to="/login" className="btn btn-primary btn-block">
            <span className="btn-label">Go to log in</span>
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
          <h1>Choose a new password</h1>
        </div>

        {error && (
          <p className="form-error" role="alert">
            <WarningCircleIcon weight="fill" aria-hidden />
            <span>{error}</span>
          </p>
        )}

        <div className="field">
          <label htmlFor="reset-password">New password</label>
          <input
            id="reset-password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby="reset-password-hint"
          />
          {fieldErrors.password
            ? <p id="reset-password-hint" className="field-error">{fieldErrors.password}</p>
            : <p id="reset-password-hint" className="field-hint">At least 8 characters, with a letter and a digit</p>}
        </div>

        <div className="field">
          <label htmlFor="reset-confirm">Confirm new password</label>
          <input
            id="reset-confirm"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            aria-invalid={Boolean(fieldErrors.confirm)}
            aria-describedby={fieldErrors.confirm ? 'reset-confirm-error' : undefined}
          />
          {fieldErrors.confirm && <p id="reset-confirm-error" className="field-error">{fieldErrors.confirm}</p>}
        </div>

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting || !token}>
          <span className="btn-label">{submitting ? 'Saving…' : 'Set new password'}</span>
        </button>

        <p className="auth-footer">
          Link expired? <Link to="/forgot-password">Request a new one</Link>
        </p>
      </form>
    </div>
  )
}

export default ResetPassword
