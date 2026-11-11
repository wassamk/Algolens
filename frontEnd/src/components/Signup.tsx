import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api, ApiError, register } from '../lib/api'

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
      <div>
        <h2>Check your e-mail</h2>
        <p>
          We sent a verification link to <strong>{registeredEmail}</strong>. The link expires in 24 hours. You can log
          in now, but uploading datasets and giving feedback need a verified account.
        </p>
        <button type="button" onClick={resend}>Resend verification e-mail</button>
        {resendMessage && <p role="status">{resendMessage}</p>}
        <p>
          <Link to="/login">Go to log in</Link>
        </p>
      </div>
    )
  }

  const field = (name: Fields, label: string, type: string, autoComplete: string) => (
    <div>
      <label htmlFor={`signup-${name}`}>{label}</label>
      <input
        id={`signup-${name}`}
        type={type}
        autoComplete={autoComplete}
        value={values[name]}
        onChange={update(name)}
        aria-invalid={Boolean(fieldErrors[name])}
        aria-describedby={fieldErrors[name] ? `signup-${name}-error` : undefined}
      />
      {fieldErrors[name] && <p id={`signup-${name}-error`}>{fieldErrors[name]}</p>}
    </div>
  )

  return (
    <form onSubmit={handleSubmit} noValidate>
      <h2>Create an account</h2>

      {error && <p role="alert">{error}</p>}

      {field('full_name', 'Full name', 'text', 'name')}
      {field('email', 'E-mail', 'email', 'email')}
      {field('password', 'Password', 'password', 'new-password')}
      {field('confirm_password', 'Confirm password', 'password', 'new-password')}

      <button type="submit" disabled={submitting}>
        {submitting ? 'Creating account…' : 'Sign up'}
      </button>

      <p>
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </form>
  )
}

export default Signup
