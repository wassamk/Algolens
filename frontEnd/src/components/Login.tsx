import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { EnvelopeIcon, SignInIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { ApiError, resendTwoFactor } from '../lib/api'
import { useAuth } from '../auth/useAuth'
import GoogleButton from './GoogleButton'
import LogoMark from './LogoMark'

// Errors the backend's Google callback sends back as /login?error=...
const GOOGLE_ERRORS: Record<string, string> = {
  google: 'Google sign-in failed. Please try again.',
  google_cancelled: 'Google sign-in was cancelled.',
  google_unavailable: 'Google sign-in is not set up on this server.',
  google_unverified: 'Your Google account has no verified e-mail address.',
  google_conflict: 'This e-mail is already linked to a different Google account.',
  suspended: 'Account is suspended.',
  locked: 'Too many failed attempts. Your account is locked for a while.',
}

// After Google sign-in with two-step login on, the backend redirects to /login#challenge=...
// (a fragment, so the token never reaches a server log).
const challengeFromHash = () => new URLSearchParams(window.location.hash.slice(1)).get('challenge')

const messageOf = (err: unknown) =>
  err instanceof ApiError ? err.message : 'Could not reach the server. Please try again.'

// Wrapped in <GuestOnly> (App.tsx), which redirects as soon as login succeeds:
// to the page the user originally asked for (UAM-12), otherwise their dashboard.
function Login() {
  const [params] = useSearchParams()
  const [challenge, setChallenge] = useState<string | null>(challengeFromHash)

  // Drop the token from the address bar once it has been read.
  useEffect(() => {
    if (window.location.hash) window.history.replaceState(null, '', window.location.pathname + window.location.search)
  }, [])

  return (
    <div className="auth-page">
      {challenge
        ? <CodeStep challenge={challenge} onChallenge={setChallenge} onRestart={() => setChallenge(null)} />
        : <PasswordStep onChallenge={setChallenge} initialError={GOOGLE_ERRORS[params.get('error') ?? ''] ?? ''} />}
    </div>
  )
}

function PasswordStep({ onChallenge, initialError }: { onChallenge: (c: string) => void; initialError: string }) {
  const { login } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(initialError)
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
      const result = await login(email.trim(), password)
      if ('challenge_token' in result) onChallenge(result.challenge_token)
    } catch (err) {
      // 401 wrong credentials, 423 locked (UAM-7), 403 suspended, 429 rate-limited (SEC-7)
      setError(messageOf(err))
      if (err instanceof ApiError && err.fields) setFieldErrors(err.fields)
    } finally {
      setSubmitting(false)
    }
  }

  return (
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

      <GoogleButton />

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
        <div className="field-label-row">
          <label htmlFor="login-password">Password</label>
          <Link to="/forgot-password">Forgot password?</Link>
        </div>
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
  )
}

// Two-step login: the 6-digit code e-mailed to the user.
function CodeStep({ challenge, onChallenge, onRestart }: {
  challenge: string
  onChallenge: (c: string) => void
  onRestart: () => void
}) {
  const { completeTwoFactor } = useAuth()

  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setNotice('')
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit code from the e-mail')
      return
    }
    setError('')
    setSubmitting(true)
    try {
      await completeTwoFactor(challenge, code)   // GuestOnly redirects once the user is set
    } catch (err) {
      setError(messageOf(err))
      setCode('')
    } finally {
      setSubmitting(false)
    }
  }

  async function resend() {
    setError('')
    setNotice('')
    try {
      const res = await resendTwoFactor(challenge)
      onChallenge(res.challenge_token)
      setNotice(res.message)
    } catch (err) {
      setError(messageOf(err))
    }
  }

  return (
    <form className="auth-card" onSubmit={handleSubmit} noValidate>
      <div className="auth-header">
        <EnvelopeIcon className="auth-icon" aria-hidden />
        <h1>Check your e-mail</h1>
        <p>We sent a 6-digit code to your e-mail address. It is valid for 10 minutes.</p>
      </div>

      {error && (
        <p className="form-error" role="alert">
          <WarningCircleIcon weight="fill" aria-hidden />
          <span>{error}</span>
        </p>
      )}
      {notice && <p className="auth-note" role="status">{notice}</p>}

      <div className="field">
        <label htmlFor="login-code">Code</label>
        <input
          id="login-code"
          className="code-input"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          aria-invalid={Boolean(error)}
          autoFocus
        />
      </div>

      <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
        <SignInIcon weight="bold" aria-hidden />
        <span className="btn-label">{submitting ? 'Checking…' : 'Verify and log in'}</span>
      </button>
      <button type="button" className="btn btn-block" onClick={resend}>
        <span className="btn-label">Send a new code</span>
      </button>

      <p className="auth-footer">
        <button type="button" className="link-button" onClick={onRestart}>Back to log in</button>
      </p>
    </form>
  )
}

export default Login
