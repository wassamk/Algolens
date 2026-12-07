import { createContext } from 'react'
import type { LoginResult, User } from '../lib/api'

export type Role = User['role']

export type AuthState = {
  // null means guest (not logged in)
  user: User | null
  // true until the saved session (refresh cookie) has been checked on first load
  loading: boolean
  // Resolves to { challenge_token } instead of logging in when two-step login is on
  login: (email: string, password: string) => Promise<LoginResult>
  completeTwoFactor: (challengeToken: string, code: string) => Promise<User>
  // Replaces the stored user after a settings change
  setUser: (user: User) => void
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)
