import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { AuthShell } from '../components/auth/AuthShell'
import { Field, FormAlert, SubmitButton } from '../components/auth/fields'
import { checkEmail, collectErrors, readError } from '../components/auth/formHelpers'
import { ApiError } from '../lib/api'
import { resendVerification, verifyEmail } from '../lib/auth'
import { useAuthStore } from '../stores/authStore'

/*
 * /verify-email?token=… — the link in the verification e-mail (UAM-3, backEnd/lib/mailer.js).
 * The token is sent once; a failed or expired link offers a form to e-mail a new one (UAM-4).
 */

type State =
  | { kind: 'checking' }
  | { kind: 'done'; message: string; email: string | null }
  | { kind: 'failed'; message: string }

export function VerifyEmailPage() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const status = useAuthStore((s) => s.status)
  const refreshUser = useAuthStore((s) => s.refreshUser)
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()
  const [state, setState] = useState<State>(() =>
    token ? { kind: 'checking' } : { kind: 'failed', message: 'This link has no verification token.' },
  )
  // Tokens are single use, so React StrictMode's second effect run must not send it again.
  const sent = useRef(false)

  useEffect(() => {
    document.title = 'Verify e-mail · AlgoLens'
    if (!token || sent.current) return
    sent.current = true
    verifyEmail(token).then(
      ({ message, email }) => setState({ kind: 'done', message, email }),
      (err: unknown) =>
        setState({ kind: 'failed', message: err instanceof ApiError ? err.message : 'The link did not work.' }),
    )
  }, [token])

  const signedIn = status === 'authenticated'
  // The link can belong to another account than the one this browser is signed in to
  // (for example a new account created after the old one's logout never reached the server).
  const verifiedEmail = state.kind === 'done' ? state.email : null
  const otherAccount = signedIn && verifiedEmail !== null && user !== null && user.email !== verifiedEmail

  // A signed-in user sees "verified" everywhere straight away (only if it is their account).
  useEffect(() => {
    if (state.kind === 'done' && signedIn && !otherAccount) void refreshUser().catch(() => undefined)
  }, [state.kind, signedIn, otherAccount, refreshUser])

  if (state.kind === 'checking') {
    return (
      <AuthShell title="Verifying your e-mail" lead="This takes a moment.">
        <p role="status" className="flex items-center gap-3 text-small text-muted">
          <span className="loading loading-spinner loading-sm" aria-hidden="true" />
          Checking the link…
        </p>
      </AuthShell>
    )
  }

  if (state.kind === 'done' && otherAccount) {
    return (
      <AuthShell title="E-mail verified" lead="That link was for a different account.">
        <FormAlert tone="success">
          {verifiedEmail} is verified. This browser is still signed in as {user.email}.
        </FormAlert>
        <button
          type="button"
          className="btn btn-neutral w-full"
          onClick={() => void logout().finally(() => navigate('/login', { replace: true }))}
        >
          Log out and log in as {verifiedEmail}
        </button>
        <Link to="/" className="btn btn-ghost w-full">
          Stay signed in as {user.email}
        </Link>
      </AuthShell>
    )
  }

  if (state.kind === 'done') {
    return (
      <AuthShell title="E-mail verified" lead="Your account is ready to use.">
        <FormAlert tone="success">{state.message}</FormAlert>
        <Link to={signedIn ? '/' : '/login'} className="btn btn-neutral w-full">
          {signedIn ? 'Go to AlgoLens' : 'Log in'}
        </Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Link not valid"
      lead="Verification links work once and expire. Ask for a new one below."
      footer={
        <Link to="/login" className="link-inline font-medium text-base-content">
          Back to log in
        </Link>
      }
    >
      <FormAlert>{state.message}</FormAlert>
      <ResendForm />
    </AuthShell>
  )
}

function ResendForm() {
  const user = useAuthStore((s) => s.user)
  const [email, setEmail] = useState(user?.email ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [sent, setSent] = useState<string>()

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    setSent(undefined)
    const errors = collectErrors({ email: checkEmail(email) })
    setError(errors.email)
    if (errors.email) return
    setBusy(true)
    try {
      setSent((await resendVerification(email.trim())).message)
    } catch (err) {
      setError(readError(err).form)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <FormAlert tone="success">{sent}</FormAlert>
      <Field
        label="E-mail"
        type="email"
        name="email"
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={error}
      />
      <SubmitButton busy={busy}>Send a new link</SubmitButton>
    </form>
  )
}
