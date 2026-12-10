import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import type { Session } from './auth'

/*
 * Shared axios client for the AlgoLens REST API (backEnd/, mounted at /api/v1).
 *
 * Auth model (Better Auth, backEnd/lib/betterAuth.js):
 * - The session is an HTTP-only cookie set by /api/v1/auth (lib/authClient.ts). The browser
 *   sends it with every request (withCredentials); JavaScript never sees a token.
 * - setSession() records who is signed in ({ user }, or null) and onSessionChange() lets the
 *   auth store follow along.
 * - When a request of a signed-in user gets 401 UNAUTHORIZED, the session has ended on the
 *   server (logout in another tab, password reset, suspension). The server has already cleared
 *   the cookie, so the client becomes a guest, and a GET is retried once as that guest.
 *
 * Errors: the backend answers { error: { code, message, fields } }. Every rejection
 * from this client is an ApiError with those fields, so callers never parse responses.
 */

export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api/v1'

export const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  timeout: 15_000,
  headers: { Accept: 'application/json' },
})

/* ---------- Errors ---------- */

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fields?: Record<string, string>

  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields
  }
}

type ErrorBody = { error?: { code?: string; message?: string; fields?: Record<string, string> } }

function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err
  if (axios.isCancel(err)) return new ApiError(0, 'CANCELLED', 'Request cancelled')
  if (err instanceof AxiosError) {
    const body = err.response?.data as ErrorBody | undefined
    if (err.response) {
      return new ApiError(
        err.response.status,
        body?.error?.code ?? 'HTTP_ERROR',
        body?.error?.message ?? err.message,
        body?.error?.fields,
      )
    }
    // No response: server down, CORS refusal or timeout.
    const code = err.code === 'ECONNABORTED' ? 'TIMEOUT' : 'NETWORK_ERROR'
    return new ApiError(0, code, 'Cannot reach the AlgoLens server. Check your connection and try again.')
  }
  return new ApiError(0, 'UNKNOWN', err instanceof Error ? err.message : 'Unexpected error')
}

/* ---------- Session (who is signed in) ---------- */

let signedIn = false
const sessionListeners = new Set<(session: Session | null) => void>()

/** True while the client believes a session cookie is set. */
export function hasSession() {
  return signedIn
}

/**
 * Starts the client-side session (after the login code, or when an existing session is found),
 * or ends it with null. Every session change goes through here, and listeners such as the auth
 * store are notified.
 */
export function setSession(session: Session | null) {
  signedIn = session !== null
  sessionListeners.forEach((fn) => fn(session))
}

/** Subscribes to session changes. Returns an unsubscribe function. */
export function onSessionChange(fn: (session: Session | null) => void) {
  sessionListeners.add(fn)
  return () => {
    sessionListeners.delete(fn)
  }
}

/* ---------- Session ended on the server ---------- */

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean }

api.interceptors.response.use(undefined, async (err: unknown) => {
  const error = toApiError(err)
  const config = (err as AxiosError).config as RetriableConfig | undefined

  // Only a plain "not signed in" 401 means the session ended. ACCOUNT_REQUIRED (guest opening
  // a locked algorithm) is an answer about the content, not about the session.
  if (error.status === 401 && error.code === 'UNAUTHORIZED' && signedIn) {
    setSession(null)
    if (config && !config._retried && config.method === 'get') {
      config._retried = true
      return api.request(config)
    }
  }
  throw error
})
