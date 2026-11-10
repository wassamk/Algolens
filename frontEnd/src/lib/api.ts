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
  status: 'ACTIVE' | 'SUSPENDED'
  theme: 'LIGHT' | 'DARK' | 'SYSTEM'
  animation_speed: number
  created_at: string
}

export async function login(email: string, password: string) {
  const res = await api<{ access_token: string; user: User }>('/auth/login', {
    method: 'POST',
    body: { email, password },
  })
  setAccessToken(res.access_token)
  return res.user
}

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
