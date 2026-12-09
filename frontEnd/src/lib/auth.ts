import { API_URL, ApiError, api, setSession } from './api'

// Typed calls for the auth and profile endpoints (backEnd/Routes/auth.js, backEnd/Routes/me.js).
// Calls that start or end a session hand it to setSession(), so the auth store and the
// axios client always agree on who is signed in.

export type Role = 'LEARNER' | 'ADMIN'
export type ThemePreference = 'LIGHT' | 'DARK' | 'SYSTEM'
/** VIS-4: playback speed multipliers accepted by PATCH /me */
export type AnimationSpeed = 0.25 | 0.5 | 1 | 1.5 | 2 | 4

/** What the backend's publicUser() returns (backEnd/lib/auth.js). Never includes the password hash. */
export type PublicUser = {
  id: string
  full_name: string
  email: string
  role: Role
  is_verified: boolean
  /** False for Google-only accounts that have not set a password */
  has_password: boolean
  google_linked: boolean
  status: 'ACTIVE' | 'SUSPENDED'
  theme: ThemePreference
  animation_speed: AnimationSpeed
  created_at: string
}

export type Session = { access_token: string; user: PublicUser }

type TwoFactorChallenge = { two_factor_required: true; challenge_token: string; message: string }
type Message = { message: string }

export type LoginResult =
  | { kind: 'signed_in'; user: PublicUser }
  | { kind: 'two_factor'; challengeToken: string; message: string }

/* ---------- Sign in and out ---------- */

/** Two-step login is mandatory (SEC), so a password login answers with a challenge: finish with verifyTwoFactor(). */
export async function login(email: string, password: string): Promise<LoginResult> {
  const { data } = await api.post<Session | TwoFactorChallenge>('/auth/login', { email, password })
  if ('two_factor_required' in data) {
    return { kind: 'two_factor', challengeToken: data.challenge_token, message: data.message }
  }
  setSession(data)
  return { kind: 'signed_in', user: data.user }
}

export async function verifyTwoFactor(challengeToken: string, code: string) {
  const { data } = await api.post<Session>('/auth/2fa/verify', { challenge_token: challengeToken, code })
  setSession(data)
  return data.user
}

/** Sends a new code. The previous code and challenge stop working, so use the returned challenge token. */
export async function resendTwoFactor(challengeToken: string) {
  const { data } = await api.post<{ challenge_token: string; message: string }>('/auth/2fa/resend', {
    challenge_token: challengeToken,
  })
  return { challengeToken: data.challenge_token, message: data.message }
}

/*
 * A logout the server never received (server down, no network) leaves the refresh cookie and
 * the server session alive, and the cookie is HTTP-only, so only the server can clear it. The
 * next page load would then restore that session (for example the verification link of a new
 * account opening as the old one). So a failed logout is remembered here and finished first.
 */
const LOGOUT_PENDING = 'algolens-logout-pending'

const storage = () => (typeof localStorage === 'undefined' ? null : localStorage)

export const isLogoutPending = () => storage()?.getItem(LOGOUT_PENDING) === '1'
export const clearLogoutPending = () => storage()?.removeItem(LOGOUT_PENDING)

/** Sends the logout; returns false when the server could not be reached or failed. */
async function sendLogout() {
  try {
    await api.post('/auth/logout')
    clearLogoutPending()
    return true
  } catch (err) {
    // A 4xx means there was nothing left to end; only a missing or failed answer stays pending.
    if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
      clearLogoutPending()
      return true
    }
    storage()?.setItem(LOGOUT_PENDING, '1')
    return false
  }
}

/** Ends the session on the server. The local session is cleared even if that call fails, and the call is retried on the next page load. */
export async function logout() {
  try {
    await sendLogout()
  } finally {
    setSession(null)
  }
}

/** Retries a logout that did not reach the server. Resolves true once nothing is pending. */
export async function finishPendingLogout() {
  return !isLogoutPending() || sendLogout()
}

/** Google sign-in is a full-page redirect. The backend sends the user back to /auth/callback. */
export function googleLoginUrl() {
  return `${API_URL}/auth/google`
}

/* ---------- Registration and recovery ---------- */

export type RegisterInput = { full_name: string; email: string; password: string }

/** Creates an unverified LEARNER and e-mails a verification link. No session is started. */
export async function register(input: RegisterInput) {
  const { data } = await api.post<{ user: PublicUser; message: string }>('/auth/register', input)
  return data
}

export async function verifyEmail(token: string) {
  return (await api.post<Message & { email: string | null }>('/auth/verify-email', { token })).data
}

export async function resendVerification(email: string) {
  return (await api.post<Message>('/auth/resend-verification', { email })).data
}

export async function forgotPassword(email: string) {
  return (await api.post<Message>('/auth/forgot-password', { email })).data
}

/** Revokes every session of the account (UAM-8), so the user must log in again. */
export async function resetPassword(token: string, password: string) {
  return (await api.post<Message>('/auth/reset-password', { token, password })).data
}

/* ---------- Profile ---------- */

export type ProfilePatch = Partial<{ full_name: string; theme: ThemePreference; animation_speed: AnimationSpeed }>

export async function getMe() {
  return (await api.get<{ user: PublicUser }>('/me')).data.user
}

export async function updateMe(patch: ProfilePatch) {
  return (await api.patch<{ user: PublicUser }>('/me', patch)).data.user
}

