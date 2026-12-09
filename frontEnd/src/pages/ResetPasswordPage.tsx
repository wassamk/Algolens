import { useEffect, useState, type SubmitEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { AuthShell } from '../components/auth/AuthShell'
import { FormAlert, PasswordField, SubmitButton } from '../components/auth/fields'
import { checkNewPassword, collectErrors, readError } from '../components/auth/formHelpers'
import { ApiError } from '../lib/api'
import { resetPassword } from '../lib/auth'

/*
 * /reset-password?token=… — the link in the password reset e-mail (UAM-9).
 * Also how Google-only accounts set a first password. A reset signs out every session (UAM-8).
 */
export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string>()
  const [done, setDone] = useState<string>()

  useEffect(() => {
    document.title = 'Reset password · AlgoLens'
  }, [])

  const backToLogin = (
    <Link to="/login" className="link-inline font-medium text-base-content">
      Back to log in
    </Link>
  )

  if (!token) {
    return (
      <AuthShell title="Link not valid" lead="This link has no reset token." footer={backToLogin}>
        <FormAlert>Open the link from the e-mail again, or ask for a new one from the log in page.</FormAlert>
      </AuthShell>
    )
  }

  if (done) {
    return (
      <AuthShell title="Password changed" lead="Log in with your new password.">
        <FormAlert tone="success">{done}</FormAlert>
        <Link to="/login" className="btn btn-neutral w-full">
          Log in
        </Link>
      </AuthShell>
    )
  }

  // An arrow function (not a hoisted declaration), so TypeScript keeps token narrowed to string.
  const submit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    setFormError(undefined)
    const found = collectErrors({
      password: checkNewPassword(password),
      confirm: !confirm ? 'Confirm password is required.' : confirm !== password ? 'The passwords do not match.' : undefined,
    })
    setErrors(found)
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      setDone((await resetPassword(token, password)).message)
    } catch (err) {
      const { form, fields } = readError(err)
      setErrors(fields.password ? { password: fields.password } : {})
      // An expired link comes back as fields.token; its full message is clearer than the field note.
      setFormError(fields.token && err instanceof ApiError ? err.message : form)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell title="Choose a new password" lead="At least 8 characters, with a letter and a digit." footer={backToLogin}>
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <FormAlert>{formError}</FormAlert>
        <PasswordField
          label="New password"
          name="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />
        <PasswordField
          label="Confirm password"
          name="confirm"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={errors.confirm}
        />
        <SubmitButton busy={busy}>Save password</SubmitButton>
      </form>
    </AuthShell>
  )
}
