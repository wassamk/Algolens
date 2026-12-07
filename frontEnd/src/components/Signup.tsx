import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link } from 'react-router'
import {
  ArrowClockwiseIcon,
  EnvelopeSimpleIcon,
  SignInIcon,
  UserPlusIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react'
import { api, ApiError, register } from '../lib/api'
import GoogleButton from './GoogleButton'
import LogoMark from './LogoMark'

type Fields = 'full_name' | 'email' | 'password' | 'confirm_password'
type Errors = Partial<Record<Fields, string>>

// Same rules as the backend (UAM-1, UAM-2) so most mistakes are caught before sending.
function validate(values: Record<Fields, string>): Errors {
  const errors: Errors = {}
  const name = values.full_name.trim()
  if (name.length < 2 || name.length > 100) errors.full_name = 'Full name must be 2–100 characters'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = 'Enter a valid e-mail address'
  const pw = values.password
  if (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) {
    errors.password = 'At least 8 characters, including a letter and a digit'
  }
  if (values.confirm_password !== pw) errors.confirm_password = 'Passwords do not match'
  return errors
}

function Signup() {
  const [values, setValues] = useState<Record<Fields, string>>({
    full_name: '',
    email: '',
    password: '',
    confirm_password: '',
  })
  const [fieldErrors, setFieldErrors] = useState<Errors>({})
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [registeredEmail, setRegisteredEmail] = useState('')
  const [resendMessage, setResendMessage] = useState('')

  const update = (field: Fields) => (e: ChangeEvent<HTMLInputElement>) =>
    setValues((v) => ({ ...v, [field]: e.target.value }))

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')

    const errors = validate(values)
    setFieldErrors(errors)
    if (Object.keys(errors).length) return

    setSubmitting(true)
    try {
      const email = values.email.trim()
      await register(values.full_name.trim(), email, values.password)
      setRegisteredEmail(email)
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message) // e.g. "An account with this e-mail already exists." (UAM-3)
        if (err.fields) setFieldErrors(err.fields as Errors)
      } else {
        setError('Could not reach the server. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  // UAM-4: let the user ask for a new verification link.
  async function resend() {
    setResendMessage('')
    try {
      const res = await api<{ message: string }>('/auth/resend-verification', {
        method: 'POST',
        body: { email: registeredEmail },
      })
      setResendMessage(res.message)
    } catch (err) {
      setResendMessage(err instanceof ApiError ? err.message : 'Could not reach the server. Please try again.')
    }
  }

  if (registeredEmail) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-header">
            <EnvelopeSimpleIcon className="auth-icon" weight="duotone" aria-hidden />
            <h1>Check your e-mail</h1>
          </div>
          <p>
            We sent a verification link to <strong>{registeredEmail}</strong>. The link expires in 24 hours.
          </p>
          <p className="auth-note">
            You can log in now, but uploading datasets and giving feedback need a verified account.
          </p>
          <Link to="/login" className="btn btn-primary btn-block">
            <SignInIcon weight="bold" aria-hidden />
            <span className="btn-label">Go to log in</span>
          </Link>
          <button type="button" className="btn btn-block" onClick={resend}>
            <ArrowClockwiseIcon weight="bold" aria-hidden />
            <span className="btn-label">Resend verification e-mail</span>
          </button>
          {resendMessage && (
            <p className="auth-footer" role="status">
              {resendMessage}
            </p>
          )}
        </div>
      </div>
    )
  }

  const field = (name: Fields, label: string, type: string, autoComplete: string, hint?: string) => {
    const error = fieldErrors[name]
    const describedBy = error ? `signup-${name}-error` : hint ? `signup-${name}-hint` : undefined
    return (
      <div className="field">
        <label htmlFor={`signup-${name}`}>{label}</label>
        <input
          id={`signup-${name}`}
          type={type}
          autoComplete={autoComplete}
          value={values[name]}
          onChange={update(name)}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
        />
        {error ? (
          <p id={`signup-${name}-error`} className="field-error">
            {error}
          </p>
        ) : (
          hint && (
            <p id={`signup-${name}-hint`} className="field-hint">
              {hint}
            </p>
          )
        )}
      </div>
    )
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit} noValidate>
        <div className="auth-header">
          <LogoMark size={48} />
          <h1>Create an account</h1>
          <p>Bookmark algorithms, export visualizations and more.</p>
        </div>

        {error && (
          <p className="form-error" role="alert">
            <WarningCircleIcon weight="fill" aria-hidden />
            <span>{error}</span>
          </p>
        )}

        <GoogleButton />

        {field('full_name', 'Full name', 'text', 'name')}
        {field('email', 'E-mail', 'email', 'email')}
        {field('password', 'Password', 'password', 'new-password', 'At least 8 characters, with a letter and a digit')}
        {field('confirm_password', 'Confirm password', 'password', 'new-password')}

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          <UserPlusIcon weight="bold" aria-hidden />
          <span className="btn-label">{submitting ? 'Creating account…' : 'Sign up'}</span>
        </button>

        <p className="auth-footer">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </div>
  )
}

export default Signup
