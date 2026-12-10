import { MailCheck } from 'lucide-react'
import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { forgotPassword, resendVerification, sendLoginCode } from '../../lib/auth'
import { useAuthStore } from '../../stores/authStore'
import { Field, FormAlert, SubmitButton } from './fields'
import { checkEmail, collectErrors, readError } from './formHelpers'

/*
 * The short steps that follow login or sign-up inside the same card:
 * asking for a reset link, entering an e-mailed code, and "check your inbox".
 */

/** UAM-9: request a password reset link. The server always answers the same way. */
export function ForgotForm({ initialEmail }: { initialEmail: string }) {
  const [email, setEmail] = useState(initialEmail)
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
      const { message } = await forgotPassword(email.trim())
      setSent(message)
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
      <SubmitButton busy={busy}>{sent ? 'Send it again' : 'Send reset link'}</SubmitButton>
    </form>
  )
}

/**
 * Second step of a two-step login: the 6-digit code from the e-mail. After a password login the
 * code is already on its way; after Google (`sendFirst`) this step sends it. The login attempt
 * itself is an HTTP-only cookie, so nothing but the code is passed around.
 */
export function CodeForm({ message, sendFirst = false }: { message?: string; sendFirst?: boolean }) {
  const verify = useAuthStore((s) => s.verifyTwoFactor)
  const [first, setFirst] = useState<{ info?: string; error?: string }>({ info: message })
  // React StrictMode runs effects twice in development; send one code, not two.
  const sent = useRef(false)

  useEffect(() => {
    if (!sendFirst || sent.current) return
    sent.current = true
    sendLoginCode().then(
      (info) => setFirst({ info }),
      (err: unknown) => setFirst({ error: readError(err).form }),
    )
  }, [sendFirst])

  if (sendFirst && !first.info && !first.error) {
    return (
      <p role="status" className="flex items-center gap-3 text-small text-muted">
        <span className="loading loading-spinner loading-sm" aria-hidden="true" />
        Sending your code…
      </p>
    )
  }

  return (
    <CodeEntry
      message={first.info}
      initialError={first.error}
      label="Login code"
      submitLabel="Verify and log in"
      onVerify={verify}
      onResend={sendLoginCode}
    />
  )
}

type CodeEntryProps = {
  message?: string
  initialError?: string
  label: string
  submitLabel: string
  /** Rejects with the server's error when the code is wrong. */
  onVerify: (code: string) => Promise<unknown>
  /** Sends a new code (the previous one stops working) and resolves with a note for the user. */
  onResend: () => Promise<string>
}

/** Any "confirm with the code we e-mailed you" step (the login code now; deleting a Google-only account later). */
export function CodeEntry({ message, initialError, label, submitLabel, onVerify, onResend }: CodeEntryProps) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(initialError)
  const [info, setInfo] = useState(message)

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!/^\d{6}$/.test(code)) return setError('Enter the 6-digit code from the e-mail.')
    setError(undefined)
    setBusy(true)
    try {
      await onVerify(code)
    } catch (err) {
      const { form, fields } = readError(err)
      setError(fields.code ?? form)
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  async function resend() {
    setError(undefined)
    try {
      setInfo(await onResend())
      setCode('')
    } catch (err) {
      setError(readError(err).form)
    }
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <FormAlert tone="success">{info}</FormAlert>
      <Field
        label={label}
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        placeholder="000000"
        className="tracking-[0.4em]"
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
        error={error}
        aside={
          <button type="button" className="link-inline text-caption text-muted" onClick={resend}>
            Send a new code
          </button>
        }
      />
      <SubmitButton busy={busy}>{submitLabel}</SubmitButton>
    </form>
  )
}

/** Shown after sign-up: the account exists but must be verified first (UAM-3, UAM-4). */
export function CheckInbox({ email }: { email: string }) {
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ tone: 'success' | 'error'; text: string }>()

  async function resend() {
    setBusy(true)
    try {
      setNote({ tone: 'success', text: (await resendVerification(email)).message })
    } catch (err) {
      setNote({ tone: 'error', text: readError(err).form ?? 'Could not send the e-mail.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start gap-3 rounded-box bg-base-200 p-4">
        <MailCheck className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
        <p className="text-small">
          We sent a verification link to <strong className="font-medium break-all">{email}</strong>. Open it to
          activate your account, then log in.
        </p>
      </div>
      {note && <FormAlert tone={note.tone}>{note.text}</FormAlert>}
      <button type="button" className="btn btn-line w-full" onClick={resend} disabled={busy} aria-busy={busy}>
        {busy && <span className="loading loading-spinner loading-sm" aria-hidden="true" />}
        Resend the link
      </button>
    </div>
  )
}
