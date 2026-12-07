import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { WarningCircleIcon } from '@phosphor-icons/react'
import { ApiError, confirmTwoFactorChange, requestTwoFactorChange } from '../lib/api'
import { useAuth } from '../auth/useAuth'
import { Badge, DashboardHeader } from './DashboardParts'

// Same look as the dashboard panels; DashboardParts' Panel is built around loading API data.
function Box({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="panel">
      <div className="panel-head"><h2>{title}</h2></div>
      {children}
    </section>
  )
}

const messageOf = (err: unknown) =>
  err instanceof ApiError ? err.message : 'Could not reach the server. Please try again.'

// Sign-in methods and two-step login for the logged-in user (learners and admins).
function SecuritySettings() {
  const { user } = useAuth()
  if (!user) return null

  return (
    <div className="security-page">
      <DashboardHeader title="Security" subtitle="How you sign in, and two-step login." />

      <Box title="Sign-in methods">
        <ul className="panel-list security-list">
          <li>
            <span>Password</span>
            {user.has_password
              ? <Badge tone="success">Set</Badge>
              : <span>Not set · <Link to="/forgot-password">Set a password</Link></span>}
          </li>
          <li>
            <span>Google</span>
            {user.google_linked
              ? <Badge tone="success">Linked</Badge>
              : <span className="security-muted">Not linked: log in with Google once to link it</span>}
          </li>
        </ul>
      </Box>

      <TwoFactorPanel />
    </div>
  )
}

function TwoFactorPanel() {
  const { user, setUser } = useAuth()
  const [challenge, setChallenge] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  if (!user) return null
  const enabled = user.two_factor_enabled

  async function start() {
    setError('')
    setNotice('')
    setBusy(true)
    try {
      const res = await requestTwoFactorChange(!enabled)
      setChallenge(res.challenge_token)
      setCode('')
      setNotice(res.message)
    } catch (err) {
      setError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  async function confirm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!challenge) return
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit code from the e-mail')
      return
    }
    setError('')
    setBusy(true)
    try {
      const res = await confirmTwoFactorChange(challenge, code)
      setUser(res.user)
      setChallenge(null)
      setNotice(res.message)
    } catch (err) {
      setError(messageOf(err))
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Box title="Two-step login">
      <div className="security-body">
        <p>
          When it is on, logging in also asks for a 6-digit code that we e-mail to you, with
          a password or with Google.{' '}
          {enabled ? <Badge tone="success">On</Badge> : <Badge>Off</Badge>}
        </p>

        {error && (
          <p className="form-error" role="alert">
            <WarningCircleIcon weight="fill" aria-hidden />
            <span>{error}</span>
          </p>
        )}
        {notice && <p className="auth-note" role="status">{notice}</p>}

        {!user.is_verified && !enabled ? (
          <p className="auth-note">Verify your e-mail address before turning on two-step login.</p>
        ) : challenge ? (
          <form className="security-code-form" onSubmit={confirm} noValidate>
            <div className="field">
              <label htmlFor="tfa-code">Code from the e-mail</label>
              <input
                id="tfa-code"
                className="code-input"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                autoFocus
              />
            </div>
            <div className="security-actions">
              <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                <span className="btn-label">{enabled ? 'Turn off' : 'Turn on'}</span>
              </button>
              <button type="button" className="btn btn-sm" onClick={() => { setChallenge(null); setNotice('') }}>
                <span className="btn-label">Cancel</span>
              </button>
            </div>
          </form>
        ) : (
          <button type="button" className="btn btn-sm" onClick={start} disabled={busy}>
            <span className="btn-label">{enabled ? 'Turn off two-step login' : 'Turn on two-step login'}</span>
          </button>
        )}
      </div>
    </Box>
  )
}

export default SecuritySettings
