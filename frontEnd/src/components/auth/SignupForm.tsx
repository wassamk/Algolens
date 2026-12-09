import { useState, type SubmitEvent } from 'react'
import { register } from '../../lib/auth'
import { Field, FormAlert, OrDivider, PasswordField, SubmitButton } from './fields'
import { checkEmail, checkName, checkNewPassword, collectErrors, readError } from './formHelpers'
import { GoogleButton } from './GoogleButton'

type Props = {
  /** Called once the account exists; the server has e-mailed a verification link (UAM-3). */
  onCreated: (email: string) => void
}

/** Creates a learner account (UAM-1 to UAM-3). No session starts until the e-mail is verified and the user logs in. */
export function SignupForm({ onCreated }: Props) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string>()
  const [fields, setFields] = useState<Record<string, string>>({})

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    const errors = collectErrors({
      full_name: checkName(name),
      email: checkEmail(email),
      password: checkNewPassword(password),
    })
    setFields(errors)
    setFormError(undefined)
    if (Object.keys(errors).length) return

    setBusy(true)
    try {
      await register({ full_name: name.trim(), email: email.trim(), password })
      onCreated(email.trim())
    } catch (err) {
      const { form, fields } = readError(err)
      setFormError(form)
      setFields(fields)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <GoogleButton label="Sign up with Google" />
      <OrDivider />
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <FormAlert>{formError}</FormAlert>
        <Field
          label="Full name"
          name="full_name"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={fields.full_name}
        />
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
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fields.password}
          hint="At least 8 characters, with a letter and a digit."
        />
        <SubmitButton busy={busy}>Create account</SubmitButton>
      </form>
    </div>
  )
}
