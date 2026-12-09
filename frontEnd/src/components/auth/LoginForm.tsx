import { useState, type SubmitEvent } from 'react'
import { useAuthStore } from '../../stores/authStore'
import { Field, FormAlert, OrDivider, PasswordField, SubmitButton } from './fields'
import { checkEmail, checkPasswordPresent, collectErrors, readError } from './formHelpers'
import { GoogleButton } from './GoogleButton'

type Props = {
  /** Called when the account has two-step login on (UAM-6): the form asks for the e-mailed code next. */
  onChallenge: (challengeToken: string, message: string) => void
  onForgot: (email: string) => void
  /** A message carried in from elsewhere, e.g. a failed Google sign-in. */
  notice?: string
}

/**
 * E-mail and password login (UAM-6, UAM-7). A successful login updates the auth store,
 * and the page redirects once the store says "authenticated".
 */
export function LoginForm({ onChallenge, onForgot, notice }: Props) {
  const login = useAuthStore((s) => s.login)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string | undefined>(notice)
  const [fields, setFields] = useState<Record<string, string>>({})

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    const errors = collectErrors({ email: checkEmail(email), password: checkPasswordPresent(password) })
    setFields(errors)
    setFormError(undefined)
    if (Object.keys(errors).length) return

    setBusy(true)
    try {
      const result = await login(email.trim(), password)
      if (result.kind === 'two_factor') onChallenge(result.challengeToken, result.message)
    } catch (err) {
      const { form, fields } = readError(err)
      setFormError(form)
      setFields(fields)
      setPassword('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <GoogleButton />
      <OrDivider />
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <FormAlert>{formError}</FormAlert>
        <Field
          label="E-mail"
          type="email"
          name="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fields.email}
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fields.password}
          aside={
            <button type="button" className="link-inline text-caption text-muted" onClick={() => onForgot(email)}>
              Forgot password?
            </button>
          }
        />
        <SubmitButton busy={busy}>Log in</SubmitButton>
      </form>
    </div>
  )
}
