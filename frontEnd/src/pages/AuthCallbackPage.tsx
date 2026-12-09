import { Navigate } from 'react-router'
import { useAuthStore } from '../stores/authStore'

/**
 * Where the backend sends the browser after a Google sign-in (backEnd/Routes/auth.js).
 * The refresh cookie is already set, so the init() call in main.tsx restores the session;
 * this page only waits for that and moves on.
 */
export function AuthCallbackPage() {
  const status = useAuthStore((s) => s.status)
  if (status === 'authenticated') return <Navigate to="/" replace />
  if (status === 'guest') return <Navigate to="/login?error=google" replace />
  return (
    <main id="main" className="grid min-h-dvh place-items-center bg-base-200">
      <p role="status" className="flex items-center gap-3 text-small text-muted">
        <span className="loading loading-spinner loading-sm" aria-hidden="true" />
        Signing you in…
      </p>
    </main>
  )
}
