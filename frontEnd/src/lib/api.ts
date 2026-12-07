// Client for the AlgoLens backend (/api/v1). The backend's CORS policy allows this origin
// with credentials, so the HTTP-only refresh-token cookie is sent on /auth requests.

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api/v1'

// Error body returned by every backend route: { error: { code, message, fields } }
export class ApiError extends Error {
  status: number
  code: string
  fields?: Record<string, string>

  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message)
    this.status = status
    this.code = code
    this.fields = fields
  }
}

// Access token lives in memory only (never localStorage); the refresh cookie restores it.
let accessToken: string | null = null
export const setAccessToken = (token: string | null) => { accessToken = token }
export const getAccessToken = () => accessToken

type Options = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
}

async function send(path: string, { method = 'GET', body, signal }: Options): Promise<Response> {
  const headers: Record<string, string> = {}
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`
  const isForm = body instanceof FormData
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json'

  return fetch(BASE_URL + path, {
    method,
    headers,
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    credentials: 'include',
    signal,
  })
}

async function parse<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const e = data?.error
    throw new ApiError(res.status, e?.code ?? 'HTTP_ERROR', e?.message ?? res.statusText, e?.fields)
  }
  return data as T
}

// One refresh at a time, shared by every request that hit a 401 together.
let refreshing: Promise<boolean> | null = null
export function refreshSession(): Promise<boolean> {
  refreshing ??= fetch(`${BASE_URL}/auth/refresh`, { method: 'POST', credentials: 'include' })
    .then(async (res) => {
      if (!res.ok) { accessToken = null; return false }
      accessToken = (await res.json()).access_token
      return true
    })
    .catch(() => false)
    .finally(() => { refreshing = null })
  return refreshing
}

// Sends a request; on an expired access token it refreshes once and retries.
export async function api<T>(path: string, options: Options = {}): Promise<T> {
  let res = await send(path, options)
  if (res.status === 401 && accessToken && !path.startsWith('/auth/')) {
    if (await refreshSession()) res = await send(path, options)
  }
  return parse<T>(res)
}

/* ---------- typed helpers for the auth flow ---------- */

export type User = {
  id: string
  full_name: string
  email: string
  role: 'LEARNER' | 'ADMIN'
  is_verified: boolean
  has_password: boolean
  google_linked: boolean
  two_factor_enabled: boolean
  status: 'ACTIVE' | 'SUSPENDED'
  theme: 'LIGHT' | 'DARK' | 'SYSTEM'
  animation_speed: number
  created_at: string
}

type Session = { access_token: string; user: User }

// Either logged in, or two-step login is on and a code was e-mailed.
export type LoginResult = { user: User } | { challenge_token: string }

export async function login(email: string, password: string): Promise<LoginResult> {
  const res = await api<Session | { two_factor_required: true; challenge_token: string }>('/auth/login', {
    method: 'POST',
    body: { email, password },
  })
  if ('challenge_token' in res) return { challenge_token: res.challenge_token }
  setAccessToken(res.access_token)
  return { user: res.user }
}

// Second login step: the 6-digit code from the e-mail.
export async function verifyTwoFactor(challenge_token: string, code: string) {
  const res = await api<Session>('/auth/2fa/verify', { method: 'POST', body: { challenge_token, code } })
  setAccessToken(res.access_token)
  return res.user
}

// Sends a new code; the returned challenge replaces the old one.
export const resendTwoFactor = (challenge_token: string) =>
  api<{ challenge_token: string; message: string }>('/auth/2fa/resend', { method: 'POST', body: { challenge_token } })

// A full-page navigation, not fetch: the browser goes to Google and comes back to /auth/callback.
export const googleSignInUrl = `${BASE_URL}/auth/google`

export const forgotPassword = (email: string) =>
  api<{ message: string }>('/auth/forgot-password', { method: 'POST', body: { email } })

export const resetPassword = (token: string, password: string) =>
  api<{ message: string }>('/auth/reset-password', { method: 'POST', body: { token, password } })

// Security settings: turning two-step login on/off is confirmed with an e-mailed code.
export const requestTwoFactorChange = (enable: boolean) =>
  api<{ challenge_token: string; message: string }>(enable ? '/me/2fa/enable' : '/me/2fa/disable', { method: 'POST' })

export const confirmTwoFactorChange = (challenge_token: string, code: string) =>
  api<{ user: User; message: string }>('/me/2fa/confirm', { method: 'POST', body: { challenge_token, code } })

export const register = (full_name: string, email: string, password: string) =>
  api<{ user: User; message: string }>('/auth/register', { method: 'POST', body: { full_name, email, password } })

export async function logout() {
  await api<void>('/auth/logout', { method: 'POST' })
  setAccessToken(null)
}

// Call on app start: restores the session from the refresh cookie if there is one.
export async function restoreSession(): Promise<User | null> {
  if (!(await refreshSession())) return null
  return (await api<{ user: User }>('/me')).user
}
