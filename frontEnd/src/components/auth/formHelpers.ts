import toast from 'react-hot-toast'
import { ApiError } from '../../lib/api'

/** Splits an API failure into per field messages and one message for the whole form. */
export function readError(err: unknown): { form?: string; fields: Record<string, string> } {
  if (err instanceof ApiError) {
    const fields = err.fields ?? {}
    // When the server named the fields, the field messages say it all, unless it is a conflict.
    const form = Object.keys(fields).length && err.status === 400 ? undefined : err.message
    return { form, fields }
  }
  return { form: 'Something went wrong. Please try again.', fields: {} }
}

/** Only same site paths, so ?next= can't send the user to another website. */
export function safeNext(next: string | null) {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : '/'
}

/* ---------- Client side checks ----------
 * Each returns an error message, or undefined when the value is fine. They run before
 * any request, so an empty or malformed form never reaches the server. The backend
 * repeats the same rules (backEnd/lib/auth.js).
 */

// name@domain.tld: no spaces, one @, and a domain ending in a letters only part of 2+ characters.
const EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/
// Letters only (any alphabet), with single spaces between words: "Ayesha Khan".
const NAME = /^\p{L}+( \p{L}+)*$/u

export const isEmail = (value: string) => EMAIL.test(value.trim())

export function checkEmail(value: string) {
  if (!value.trim()) return 'E-mail is required.'
  if (!isEmail(value)) return 'Enter a valid e-mail address, like name@example.com.'
}

export function checkName(value: string) {
  const name = value.trim()
  if (!name) return 'Full name is required.'
  if (!NAME.test(name)) return 'Name can only contain letters, with single spaces between words.'
  if (name.length < 2 || name.length > 100) return 'Name must be 2 to 100 characters.'
}

/** Login only needs the password to be there; its strength is checked at sign-up. */
export function checkPasswordPresent(value: string) {
  if (!value) return 'Password is required.'
}

export function checkNewPassword(value: string) {
  if (!value) return 'Password is required.'
  if (value.length < 8 || !/[A-Za-z]/.test(value) || !/\d/.test(value)) {
    return 'Password must be at least 8 characters, with a letter and a digit.'
  }
}

/**
 * Collects the failed checks into a field map. When something failed, the first
 * message is also shown as a toast (one at a time, so repeated clicks don't stack them).
 */
export function collectErrors(checks: Record<string, string | undefined>) {
  const errors: Record<string, string> = {}
  for (const [field, message] of Object.entries(checks)) if (message) errors[field] = message
  const first = Object.values(errors)[0]
  if (first) {
    const empty = Object.values(errors).filter((m) => m.endsWith('is required.')).length
    toast.error(empty > 1 ? 'Please fill in all the fields.' : first, { id: 'form-check' })
  }
  return errors
}
