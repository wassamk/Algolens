import { ArrowLeft } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router'
import { CheckInbox, CodeForm, ForgotForm } from '../components/auth/AuthSteps'
import { AuthShell } from '../components/auth/AuthShell'
import { LoginForm } from '../components/auth/LoginForm'
import { SignupForm } from '../components/auth/SignupForm'
import { useAuthStore } from '../stores/authStore'

/*
 * /login and /signup: one card, the brand and motto on one half, the form on the other.
 * Small follow up steps (reset link, login code, "check your inbox") replace the form
 * inside the same card, so the user never leaves the page mid flow.
 *
 * Once the auth store says "authenticated", it sends the user on to ?next= (or home).
 */

type Mode = 'login' | 'signup'
type Step =
  | { kind: 'form' }
  | { kind: 'forgot'; email: string }
  | { kind: 'code'; challengeToken: string; message: string }
  | { kind: 'sent'; email: string }

// Errors the backend's Google callback puts in ?error= (backEnd/Routes/auth.js).
const GOOGLE_ERRORS: Record<string, string> = {
  google: 'Google sign-in did not work. Please try again.',
  google_cancelled: 'Google sign-in was cancelled.',
  google_unavailable: 'Google sign-in is not available right now. Use your e-mail and password instead.',
  google_unverified: 'Your Google account has no verified e-mail address.',
  google_conflict: 'This e-mail is already linked to a different Google account.',
  suspended: 'This account is suspended.',
  locked: 'Too many failed attempts. Your account is locked for 15 minutes.',
}

/** Only same site paths, so ?next= can't send the user to another website. */
function safeNext(next: string | null) {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : '/'
}

const COPY: Record<Mode | Exclude<Step['kind'], 'form'>, { title: string; lead: string }> = {
  login: { title: 'Welcome back', lead: 'Log in to pick up where you left off.' },
  signup: { title: 'Create your account', lead: 'Unlock the full library, your own inputs and saved runs.' },
  forgot: { title: 'Reset your password', lead: 'Enter your e-mail and we will send you a link to choose a new one.' },
  code: { title: 'Check your e-mail', lead: 'Enter the code we sent you to finish logging in.' },
  sent: { title: 'Verify your e-mail', lead: 'One last step before you can log in.' },
}

export function AuthPage({ mode }: { mode: Mode }) {
  const status = useAuthStore((s) => s.status)
  const [params] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const next = safeNext(params.get('next'))

  // A Google sign-in that needs two-step login comes back as /login#challenge=…
  const [step, setStep] = useState<Step>(() => {
    const challenge = new URLSearchParams(location.hash.slice(1)).get('challenge')
    return challenge
      ? { kind: 'code', challengeToken: challenge, message: 'We e-mailed you a 6-digit code.' }
      : { kind: 'form' }
  })
  const [notice] = useState(() => GOOGLE_ERRORS[params.get('error') ?? ''])

  // Drop ?error= and #challenge= from the address bar once read, so a reload doesn't replay them.
  useEffect(() => {
    if (params.has('error') || location.hash) {
      const rest = new URLSearchParams(params)
      rest.delete('error')
      void navigate({ pathname: location.pathname, search: rest.size ? `?${rest}` : '' }, { replace: true })
    }
    // Only on first render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const copy = COPY[step.kind === 'form' ? mode : step.kind]
  useEffect(() => {
    document.title = `${mode === 'login' ? 'Log in' : 'Sign up'} · AlgoLens`
  }, [mode])

  if (status === 'authenticated') return <Navigate to={next} replace />

  const search = next === '/' ? '' : `?next=${encodeURIComponent(next)}`
  const backToForm = () => setStep({ kind: 'form' })

  const footer =
    step.kind === 'form' && mode === 'login' ? (
      <>
        New to AlgoLens?{' '}
        <Link to={`/signup${search}`} className="link-inline font-medium text-base-content">
          Create an account
        </Link>
      </>
    ) : step.kind === 'form' ? (
      <>
        Already have an account?{' '}
        <Link to={`/login${search}`} className="link-inline font-medium text-base-content">
          Log in
        </Link>
      </>
    ) : step.kind === 'sent' ? (
      <Link to={`/login${search}`} className="link-inline font-medium text-base-content">
        Go to log in
      </Link>
    ) : (
      <button type="button" className="btn btn-ghost btn-sm text-muted" onClick={backToForm}>
        <ArrowLeft className="size-4" aria-hidden="true" /> Back to log in
      </button>
    )

  return (
    <AuthShell title={copy.title} lead={copy.lead} footer={footer}>
      {step.kind === 'form' &&
        (mode === 'login' ? (
          <LoginForm
            notice={notice}
            onForgot={(email) => setStep({ kind: 'forgot', email })}
            onChallenge={(challengeToken, message) => setStep({ kind: 'code', challengeToken, message })}
          />
        ) : (
          <SignupForm onCreated={(email) => setStep({ kind: 'sent', email })} />
        ))}
      {step.kind === 'forgot' && <ForgotForm initialEmail={step.email} />}
      {step.kind === 'code' && <CodeForm challengeToken={step.challengeToken} message={step.message} />}
      {step.kind === 'sent' && <CheckInbox email={step.email} />}
    </AuthShell>
  )
}
