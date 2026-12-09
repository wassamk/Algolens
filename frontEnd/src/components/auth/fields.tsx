import { Eye, EyeOff } from 'lucide-react'
import { useId, useState, type InputHTMLAttributes } from 'react'

/*
 * Form pieces shared by the login, sign-up, password reset request and code forms.
 * Each field has a visible label, and its error is linked with aria-describedby so
 * screen readers read it with the field.
 */

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  error?: string
  hint?: string
  /** Shown on the right of the label row, e.g. a "Forgot password?" link. */
  aside?: React.ReactNode
}

export function Field({ label, error, hint, aside, id, className = '', ...input }: FieldProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const noteId = `${inputId}-note`
  const note = error ?? hint
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={inputId} className="text-small font-medium">
          {label}
        </label>
        {aside}
      </div>
      <input
        id={inputId}
        className={`input w-full ${error ? 'input-error' : ''} ${className}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? noteId : undefined}
        {...input}
      />
      {note && (
        <p id={noteId} className={`text-caption ${error ? 'text-error' : 'text-subtle'}`}>
          {note}
        </p>
      )}
    </div>
  )
}

/** Password input with a show/hide button inside the field. */
export function PasswordField({ label, error, hint, aside, id, className = '', ...input }: FieldProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const noteId = `${inputId}-note`
  const note = error ?? hint
  const [visible, setVisible] = useState(false)
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={inputId} className="text-small font-medium">
          {label}
        </label>
        {aside}
      </div>
      <div className={`input w-full pr-1 ${error ? 'input-error' : ''}`}>
        <input
          id={inputId}
          type={visible ? 'text' : 'password'}
          className={`grow ${className}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? noteId : undefined}
          {...input}
        />
        <button
          type="button"
          className="btn btn-ghost btn-xs btn-square text-muted"
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
        </button>
      </div>
      {note && (
        <p id={noteId} className={`text-caption ${error ? 'text-error' : 'text-subtle'}`}>
          {note}
        </p>
      )}
    </div>
  )
}

/** Message for the whole form, announced as soon as it appears. */
export function FormAlert({ tone = 'error', children }: { tone?: 'error' | 'success'; children: React.ReactNode }) {
  if (!children) return null
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-field border px-3.5 py-2.5 text-small ${
        tone === 'error'
          ? 'border-error/30 bg-error/8 text-error'
          : 'border-success/30 bg-success/8 text-success'
      }`}
    >
      {children}
    </div>
  )
}

export function SubmitButton({ busy, children }: { busy: boolean; children: React.ReactNode }) {
  return (
    <button type="submit" className="btn btn-neutral w-full" disabled={busy} aria-busy={busy}>
      {busy && <span className="loading loading-spinner loading-sm" aria-hidden="true" />}
      {children}
    </button>
  )
}

/** Thin "or" rule between the Google button and the e-mail form. */
export function OrDivider() {
  return (
    <div className="flex items-center gap-3 text-caption text-subtle" aria-hidden="true">
      <span className="h-px flex-1 bg-hairline" />
      or
      <span className="h-px flex-1 bg-hairline" />
    </div>
  )
}
