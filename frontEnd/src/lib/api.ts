import axios, { AxiosError, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios'
import type { Session } from './auth'

/*
 * Shared axios client for the AlgoLens REST API (backEnd/, mounted at /api/v1).
 *
 * Auth model (backEnd/lib/auth.js):
 * - Login, two-step verification and refresh return { access_token, user }. setSession()
 *   keeps the 15-minute JWT only in memory (never in localStorage) and sends it as
 *   `Authorization: Bearer`; onSessionChange() lets the auth store follow along.
 * - The refresh token is an HTTP-only cookie scoped to /api/v1/auth, so every request
 *   needs withCredentials. POST /auth/refresh rotates it and returns a new access token.
 * - When a request gets 401 UNAUTHORIZED, the client refreshes once and retries it.
 *   Concurrent 401s share one refresh call.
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

/* ---------- Session (access token in memory) ---------- */

let accessToken: string | null = null
const sessionListeners = new Set<(session: Session | null) => void>()

export function getAccessToken() {
  return accessToken
}

/**
 * Starts the client-side session (after login, two-step verification or refresh), or ends
 * it with null. Every session change goes through here, and listeners such as the auth
 * store are notified.
 */
export function setSession(session: Session | null) {
  accessToken = session?.access_token ?? null
  sessionListeners.forEach((fn) => fn(session))
}

/** Subscribes to session changes. Returns an unsubscribe function. */
export function onSessionChange(fn: (session: Session | null) => void) {
  sessionListeners.add(fn)
  return () => {
    sessionListeners.delete(fn)
  }
}

api.interceptors.request.use((config) => {
  if (accessToken && !config.headers.has('Authorization')) {
    config.headers.set('Authorization', `Bearer ${accessToken}`)
  }
  return config
})

/* ---------- Refresh on 401 ---------- */

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean }

let refreshing: Promise<Session | null> | null = null

/**
 * Exchanges the refresh cookie for a new session ({ access_token, user }); the backend
 * rotates the cookie on every call. Resolves null when there is no valid session.
 * Only an auth failure (401/403) ends the local session. A network error leaves it
 * as it is, so a brief outage doesn't sign the user out.
 *
 * Tabs take turns (Web Locks): each refresh uses up the cookie it sends, so two tabs
 * refreshing with the same cookie at once would sign one of them out. Inside the lock,
 * each tab sends the cookie the previous tab's refresh left behind.
 */
export function refreshSession(): Promise<Session | null> {
  refreshing ??= withRefreshLock(() => api.post<Session>('/auth/refresh', undefined, { _retried: true } as AxiosRequestConfig))
    .then((res) => {
      setSession(res.data)
      return res.data
    })
    .catch((err: unknown) => {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) setSession(null)
      return null
    })
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

/** Runs `fn` while holding a lock shared by every tab of this site, where the browser has Web Locks. */
function withRefreshLock<T>(fn: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
  return locks ? locks.request('algolens-refresh', fn) : fn()
}

api.interceptors.response.use(undefined, async (err: unknown) => {
  const error = toApiError(err)
  const config = (err as AxiosError).config as RetriableConfig | undefined

  // Only plain "session expired" 401s are retried. ACCOUNT_REQUIRED (guest opening a locked
  // algorithm) and the auth endpoints themselves are answered as they are.
  const canRetry =
    error.status === 401 &&
    error.code === 'UNAUTHORIZED' &&
    config &&
    !config._retried &&
    !config.url?.startsWith('/auth/') &&
    accessToken !== null

  if (canRetry) {
    const session = await refreshSession()
    if (session) {
      config._retried = true
      config.headers.set('Authorization', `Bearer ${session.access_token}`)
      return api.request(config)
    }
  }
  throw error
})
