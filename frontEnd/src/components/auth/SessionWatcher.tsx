import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { useAuthStore } from '../../stores/authStore'

/**
 * Re-checks the session with the server on every page change and whenever the tab comes
 * back into view, so a session that ended elsewhere (logout in another tab, password
 * change, suspension) signs this tab out before it shows anything that needs an account.
 * Renders nothing.
 */
export function SessionWatcher() {
  const { pathname } = useLocation()
  const checkSession = useAuthStore((s) => s.checkSession)

  useEffect(() => {
    void checkSession()
  }, [pathname, checkSession])

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void checkSession()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
    }
  }, [checkSession])

  return null
}
