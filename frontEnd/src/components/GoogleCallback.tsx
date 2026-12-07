import { Navigate } from 'react-router'
import { useAuth } from '../auth/useAuth'

// The backend's Google callback sets the refresh cookie and redirects here. AuthProvider restores
// the session from that cookie on load, so this page only waits for it and moves on.
function GoogleCallback() {
  const { user, loading } = useAuth()
  if (loading) return <p role="status">Signing you in…</p>
  if (!user) return <Navigate to="/login?error=google" replace />
  return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/learner'} replace />
}

export default GoogleCallback
