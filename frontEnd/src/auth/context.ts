import { createContext } from 'react'
import type { User } from '../lib/api'

export type Role = User['role']

export type AuthState = {
  // null means guest (not logged in)
  user: User | null
  // true until the saved session (refresh cookie) has been checked on first load
  loading: boolean
  login: (email: string, password: string) => Promise<User>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)
