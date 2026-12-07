import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AuthContext } from './context'
import * as api from '../lib/api'
import type { User } from '../lib/api'

// Holds the logged-in user for the whole app.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  // On first load, restore the session from the HTTP-only refresh cookie (if any).
  useEffect(() => {
    let active = true
    api.restoreSession()
      .then((u) => { if (active) setUser(u) })
      .catch(() => { if (active) setUser(null) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const result = await api.login(email, password)
    if ('user' in result) setUser(result.user)
    return result
  }, [])

  const completeTwoFactor = useCallback(async (challengeToken: string, code: string) => {
    const u = await api.verifyTwoFactor(challengeToken, code)
    setUser(u)
    return u
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.logout()
    } finally {
      api.setAccessToken(null)
      setUser(null)
    }
  }, [])

  const value = useMemo(
    () => ({ user, loading, login, completeTwoFactor, setUser, logout }),
    [user, loading, login, completeTwoFactor, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
