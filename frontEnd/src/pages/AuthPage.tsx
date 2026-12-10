import { ArrowLeft } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router'
import { CheckInbox, CodeForm, ForgotForm } from '../components/auth/AuthSteps'
import { AuthShell } from '../components/auth/AuthShell'
import { safeNext } from '../components/auth/formHelpers'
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
  | { kind: 'code'; message?: string; sendFirst?: boolean }
  | { kind: 'sent'; email: string }

// Errors Better Auth's Google callback puts in ?error= (backEnd/lib/betterAuth.js), lower-cased.
// Anything else gets the generic message.
const GOOGLE_ERRORS: Record<string, string> = {
  access_denied: 'Google sign-in was cancelled.',
  account_not_linked:
    'This e-mail already has an AlgoLens account that is not verified yet. Open the link we e-mailed you (or log in with your password), then use Google.',
  email_not_found: 'Your Google account has no verified e-mail address.',
  account_already_linked_to_different_user: 'This Google account is already linked to a different AlgoLens account.',
  account_suspended: 'This account is suspended.',
  account_locked: 'Too many failed attempts. Your account is locked for 15 minutes.',
}
const GOOGLE_FAILED = 'Google sign-in did not work. Please try again.'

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

  // Google comes back as /login?step=code: the e-mailed code finishes that login too.
  const [step, setStep] = useState<Step>(() =>
    params.get('step') === 'code' ? { kind: 'code', sendFirst: true } : { kind: 'form' },
  )
  const [notice] = useState(() => {
    const error = params.get('error')
    return error ? (GOOGLE_ERRORS[error.toLowerCase()] ?? GOOGLE_FAILED) : undefined
  })

  // Drop ?error= and ?step= from the address bar once read, so a reload doesn't replay them.
  useEffect(() => {
    if (params.has('error') || params.has('step')) {
      const rest = new URLSearchParams(params)
      rest.delete('error')
      rest.delete('error_description')
      rest.delete('step')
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
            onChallenge={(message) => setStep({ kind: 'code', message })}
          />
        ) : (
          <SignupForm onCreated={(email) => setStep({ kind: 'sent', email })} />
        ))}
      {step.kind === 'forgot' && <ForgotForm initialEmail={step.email} />}
      {step.kind === 'code' && <CodeForm message={step.message} sendFirst={step.sendFirst} />}
      {step.kind === 'sent' && <CheckInbox email={step.email} />}
    </AuthShell>
  )
}
