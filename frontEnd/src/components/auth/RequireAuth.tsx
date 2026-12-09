import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { useAuthStatus } from '../../stores/authStore'

/**
 * Renders its children only for a signed-in user. Guests are sent to /login, which
 * brings them back here afterwards (?next=). While the session is still being restored
 * it shows a quiet placeholder, so a signed-in user is never bounced to the login page.
 * If the session ends while the page is open (for example a logout in another tab), the
 * status turns 'guest' and the page is replaced by the redirect at once.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const status = useAuthStatus()
  const { pathname, search } = useLocation()

  if (status === 'unknown') {
    return (
      <main id="main" className="section">
        <p role="status" className="container-prose flex items-center gap-3 text-small text-muted">
          <span className="loading loading-spinner loading-sm" aria-hidden="true" /> Checking your session…
        </p>
      </main>
    )
  }
  if (status === 'guest') return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />
  return children
}
