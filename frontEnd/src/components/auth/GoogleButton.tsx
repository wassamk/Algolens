import { useState } from 'react'
import toast from 'react-hot-toast'
import { useSearchParams } from 'react-router'
import { signInWithGoogle } from '../../lib/auth'
import { readError, safeNext } from './formHelpers'

/**
 * Google sign-in (Better Auth): the browser leaves for Google and comes back to the login page,
 * which asks for the e-mailed code (two-step login applies to Google too). The same button
 * signs in or creates an account.
 */
export function GoogleButton({ label = 'Continue with Google' }: { label?: string }) {
  const [params] = useSearchParams()
  const [busy, setBusy] = useState(false)

  async function start() {
    setBusy(true)
    try {
      await signInWithGoogle(safeNext(params.get('next')))
      // The page is navigating away to Google; keep the spinner until it does.
    } catch (err) {
      toast.error(readError(err).form ?? 'Google sign-in did not work. Please try again.')
      setBusy(false)
    }
  }

  return (
    <button type="button" className="btn btn-line w-full" onClick={() => void start()} disabled={busy} aria-busy={busy}>
      {busy && <span className="loading loading-spinner loading-sm" aria-hidden="true" />}
      {/* Google's mark keeps its own brand colours in both themes. */}
      <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.81z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.96-1.07 7.94-2.9l-3.88-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.13 0-5.78-2.11-6.72-4.95H1.27v3.11A12 12 0 0 0 12 24z"
        />
        <path
          fill="#FBBC05"
          d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58V6.6H1.27a12 12 0 0 0 0 10.8l4.01-3.11z"
        />
        <path
          fill="#EA4335"
          d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44A11.53 11.53 0 0 0 12 0 12 12 0 0 0 1.27 6.6l4.01 3.11C6.22 6.88 8.87 4.77 12 4.77z"
        />
      </svg>
      {label}
    </button>
  )
}
