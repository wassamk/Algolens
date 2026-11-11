import type { ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { useAuth } from './useAuth'
import type { Role } from './context'

function Loading() {
  return <p role="status">Loading…</p>
}

// Only for logged-in users, optionally limited to some roles.
// Guests are sent to /login and brought back afterwards (UAM-12).
// The backend enforces the same rules on every request (SEC-4); this only decides what to show.
export function RequireRole({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <Loading />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (roles && !roles.includes(user.role)) {
    return (
      <div>
        <h2>Not allowed</h2>
        <p>You don't have permission to view this page.</p>
        <Link to="/">Go home</Link>
      </div>
    )
  }
  return children
}

// Only for guests (login, signup). A logged-in user is sent to the page they originally
// asked for (UAM-12), otherwise to their role's dashboard. This also runs right after a
// successful login, because the login page re-renders as soon as the user is set.
export function GuestOnly({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Loading />
  if (user) {
    const from = (location.state as { from?: string } | null)?.from
    return <Navigate to={from ?? (user.role === 'ADMIN' ? '/admin' : '/learner')} replace />
  }
  return children
}
