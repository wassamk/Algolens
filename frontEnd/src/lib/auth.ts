import { ApiError, api, setSession } from './api'
import { authCall, authClient } from './authClient'

/*
 * Sign-in, sign-up and account calls. Authentication goes through the Better Auth client
 * (lib/authClient.ts, backEnd/lib/betterAuth.js); the profile is the AlgoLens API
 * (GET/PATCH /me, backEnd/Routes/me.js). Calls that start or end a session hand it to
 * setSession(), so the auth store and the axios client always agree on who is signed in.
 */

export type Role = 'LEARNER' | 'ADMIN'
export type ThemePreference = 'LIGHT' | 'DARK' | 'SYSTEM'
/** VIS-4: playback speed multipliers accepted by PATCH /me */
export type AnimationSpeed = 0.25 | 0.5 | 1 | 1.5 | 2 | 4

/** What the backend's publicUser() returns (backEnd/lib/auth.js). Never includes a password. */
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

/** Who is signed in. The session itself is an HTTP-only cookie the browser holds. */
export type Session = { user: PublicUser }

/** Two-step login is mandatory (SEC): a correct password always leads to the code step. */
export type LoginResult = { kind: 'two_factor'; message: string }

const CODE_SENT = 'We e-mailed you a 6-digit code.'

/* ---------- Sign in and out ---------- */

/** Checks the password, then e-mails the login code. Finish with verifyTwoFactor(). */
export async function login(email: string, password: string): Promise<LoginResult> {
  const data = await authCall(authClient.signIn.email({ email, password }))
  if (!('twoFactorRedirect' in data) || !data.twoFactorRedirect) {
    // Every account has two-step login on, so the server never starts a session here.
    throw new ApiError(500, 'UNEXPECTED', 'Something went wrong. Please try again.')
  }
  return { kind: 'two_factor', message: await sendLoginCode() }
}

/**
 * E-mails a login code for the open login attempt (password or Google). Sending again
 * replaces the previous code. The attempt itself is a short-lived HTTP-only cookie.
 */
export async function sendLoginCode() {
  await authCall(authClient.twoFactor.sendOtp())
  return CODE_SENT
}

/** Second step: the e-mailed code starts the session. */
export async function verifyTwoFactor(code: string) {
  await authCall(authClient.twoFactor.verifyOtp({ code }))
  const user = await getMe()
  setSession({ user })
  return user
}

/** Restores the session the browser's cookie names, or becomes a guest. Network errors propagate. */
export async function restoreSession() {
  try {
    const user = await getMe()
    setSession({ user })
    return user
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
      setSession(null)
      return null
    }
    throw err
  }
}

/*
 * A logout the server never received (server down, no network) leaves the session cookie and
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
    await authCall(authClient.signOut())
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

/**
 * Google sign-in leaves the site: the browser goes to Google and comes back through the
 * backend to /login?step=code (the login code is required for Google too), or to
 * /login?error=… when it did not work. `next` is where to go once signed in.
 */
export async function signInWithGoogle(next = '/') {
  const origin = window.location.origin
  const keep = next === '/' ? '' : `next=${encodeURIComponent(next)}`
  await authCall(
    authClient.signIn.social({
      provider: 'google',
      callbackURL: `${origin}/login?step=code${keep ? `&${keep}` : ''}`,
      newUserCallbackURL: `${origin}/login?step=code${keep ? `&${keep}` : ''}`,
      errorCallbackURL: `${origin}/login${keep ? `?${keep}` : ''}`,
    }),
  )
}

/* ---------- Registration and recovery ---------- */

export type RegisterInput = { full_name: string; email: string; password: string }

const SIGNED_UP = 'Check your e-mail to verify your account.'

/**
 * Creates an unverified LEARNER and e-mails a verification link. No session is started.
 * An address that is already registered gets the same answer, so sign-up can't be used to
 * find out who has an account.
 */
export async function register(input: RegisterInput) {
  await authCall(authClient.signUp.email({ name: input.full_name, email: input.email, password: input.password }))
  return { message: SIGNED_UP }
}

/** The address a verification token was issued for (its payload is not secret: the link holder owns that inbox). */
function emailInToken(token: string): string | null {
  try {
    const payload = token.split('.')[1] ?? ''
    const json = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as { email?: unknown }
    return typeof json.email === 'string' ? json.email : null
  } catch {
    return null
  }
}

const LINK_EXPIRED = { message: 'This verification link is invalid or has expired', fields: { token: 'Invalid or expired' } }

export async function verifyEmail(token: string) {
  await authCall(authClient.verifyEmail({ query: { token } }), {
    INVALID_TOKEN: LINK_EXPIRED,
    TOKEN_EXPIRED: LINK_EXPIRED,
    USER_NOT_FOUND: LINK_EXPIRED,
  })
  return { message: 'E-mail verified. You can now log in.', email: emailInToken(token) }
}

export async function resendVerification(email: string) {
  await authCall(authClient.sendVerificationEmail({ email }))
  return { message: 'If that account exists and is unverified, a new link has been sent.' }
}

export async function forgotPassword(email: string) {
  await authCall(authClient.requestPasswordReset({ email }))
  return { message: 'If an account exists for that e-mail, a reset link has been sent.' }
}

/** Revokes every session of the account (UAM-8), so the user must log in again. */
export async function resetPassword(token: string, password: string) {
  await authCall(authClient.resetPassword({ token, newPassword: password }), {
    INVALID_TOKEN: { message: 'This reset link is invalid or has expired', fields: { token: 'Invalid or expired' } },
  })
  return { message: 'Password updated. Please log in.' }
}

/* ---------- Profile ---------- */

export type ProfilePatch = Partial<{ full_name: string; theme: ThemePreference; animation_speed: AnimationSpeed }>

export async function getMe() {
  return (await api.get<{ user: PublicUser }>('/me')).data.user
}

export async function updateMe(patch: ProfilePatch) {
  return (await api.patch<{ user: PublicUser }>('/me', patch)).data.user
}
