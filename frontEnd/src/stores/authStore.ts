import { create } from 'zustand'
import { onSessionChange, setSession } from '../lib/api'
import * as auth from '../lib/auth'
import { announce, onAuthMessage } from '../lib/authSync'
import type { LoginResult, ProfilePatch, PublicUser } from '../lib/auth'

/*
 * Who is signed in.
 *
 * - The store follows the session in lib/api.ts through onSessionChange(). The login code,
 *   a session that ended on the server (401 from any request), and logout all update it the
 *   same way, so the store and the axios client never disagree.
 * - Nothing is persisted. The session is an HTTP-only cookie (Better Auth), and after a reload
 *   init() asks the server who that cookie belongs to (GET /me).
 * - status 'unknown' means "not checked yet". The UI shows a neutral placeholder until
 *   init() settles, instead of flashing "Log in" for a signed-in user.
 * - Tabs stay in step (lib/authSync.ts): logging out in one tab signs every tab out, and
 *   logging in lets the other tabs pick up the session. checkSession() asks the server
 *   whether the session is still alive; SessionWatcher calls it on every page change and
 *   whenever the tab comes back into view.
 */

export type AuthStatus = 'unknown' | 'authenticated' | 'guest'

type AuthState = {
  user: PublicUser | null
  status: AuthStatus
  /** Restores the session from the session cookie. Safe to call more than once. */
  init: () => Promise<void>
  login: (email: string, password: string) => Promise<LoginResult>
  /** Finishes a login (password or Google) with the e-mailed code. */
  verifyTwoFactor: (code: string) => Promise<void>
  logout: () => Promise<void>
  /**
   * Confirms with the server that the session is still alive (GET /me). If it has ended
   * (logged out elsewhere, password reset, account suspended), the 401 turns the store
   * into 'guest'. Does nothing for guests or if checked very recently.
   */
  checkSession: () => Promise<void>
  /** Saves profile changes on the server (PATCH /me) and stores the updated user. */
  updateProfile: (patch: ProfilePatch) => Promise<void>
  /** Re-reads the user from the server (GET /me), for example after verifying the e-mail. */
  refreshUser: () => Promise<void>
}

let initPromise: Promise<void> | null = null
let lastCheck = 0
/** Page changes and focus events can arrive together; one check covers them all. */
const CHECK_INTERVAL_MS = 2000

export const useAuthStore = create<AuthState>()((set, get) => ({
  user: null,
  status: 'unknown',

  init: () =>
    (initPromise ??= (async () => {
      // A logout that never reached the server is finished first; until it is, the old
      // session must not be restored from the cookie (lib/auth.ts, finishPendingLogout).
      if (!(await auth.finishPendingLogout())) return set({ user: null, status: 'guest' })
      // A session found already updated the store through onSessionChange.
      // No session (or the server is unreachable) means the visitor browses as a guest.
      const user = await auth.restoreSession().catch(() => null)
      if (!user) set({ user: null, status: 'guest' })
    })()),

  login: (email, password) => auth.login(email, password),

  verifyTwoFactor: async (code) => {
    // End a previous account's session that a failed logout left behind, before replacing it.
    await auth.finishPendingLogout()
    await auth.verifyTwoFactor(code)
    auth.clearLogoutPending()
    announce({ type: 'login' })
  },

  logout: async () => {
    try {
      await auth.logout()
    } finally {
      announce({ type: 'logout' })
    }
  },

  checkSession: async () => {
    if (get().status !== 'authenticated') return
    const now = Date.now()
    if (now - lastCheck < CHECK_INTERVAL_MS) return
    lastCheck = now
    try {
      set({ user: await auth.getMe() })
    } catch {
      // An ended session was already handled by the 401 interceptor (the session is
      // cleared). A network error keeps the session, as everywhere else.
    }
  },

  updateProfile: async (patch) => {
    const user = await auth.updateMe(patch)
    set({ user })
  },

  refreshUser: async () => {
    const user = await auth.getMe()
    set({ user })
  },
}))

onSessionChange((session) => {
  useAuthStore.setState(
    session ? { user: session.user, status: 'authenticated' } : { user: null, status: 'guest' },
  )
})

onAuthMessage((message) => {
  const { status } = useAuthStore.getState()
  // Another tab logged out: the server session is gone, so drop ours without asking.
  if (message.type === 'logout' && status !== 'guest') setSession(null)
  // Another tab logged in: the shared session cookie now names a session, so use it.
  if (message.type === 'login' && status !== 'authenticated' && !auth.isLogoutPending()) {
    void auth.restoreSession().catch(() => undefined)
  }
})

/* ---------- Selectors ---------- */

export const useCurrentUser = () => useAuthStore((s) => s.user)
export const useAuthStatus = () => useAuthStore((s) => s.status)
export const useIsAuthenticated = () => useAuthStore((s) => s.status === 'authenticated')
export const useIsAdmin = () => useAuthStore((s) => s.user?.role === 'ADMIN')
