import { createAuthClient } from 'better-auth/client'
import { twoFactorClient } from 'better-auth/client/plugins'
import { API_URL, ApiError } from './api'

/*
 * Better Auth client for /api/v1/auth (backEnd/lib/betterAuth.js). The session is an HTTP-only
 * cookie the browser sends by itself (credentials: 'include'); no token is kept in JavaScript.
 *
 * Better Auth answers errors as { code, message } (the Express routes use { error: { … } }).
 * authCall() turns either into the same ApiError the axios client throws, with the field
 * messages the forms show, so components never see the difference.
 */
export const authClient = createAuthClient({
  baseURL: `${API_URL}/auth`,
  fetchOptions: {
    credentials: 'include',
    // Looks fetch up on every call (the client would otherwise keep the one it saw at start),
    // so tests can answer with a fake server (src/test/fakeServer.ts).
    customFetchImpl: (input, init) => globalThis.fetch(input, init),
  },
  plugins: [twoFactorClient()],
})

type FetchError = {
  status?: number
  statusText?: string
  code?: string
  message?: string
  fields?: Record<string, string>
  /** Answers from the Express layer in front of Better Auth (rate limits). */
  error?: { code?: string; message?: string; fields?: Record<string, string> }
}

type Shown = { message: string; fields?: Record<string, string> }

/** Better Auth error codes, in the words (and form fields) the AlgoLens forms use. */
const MESSAGES: Record<string, Shown> = {
  INVALID_EMAIL_OR_PASSWORD: { message: 'Invalid e-mail or password' },
  ACCOUNT_SUSPENDED: { message: 'This account is suspended.' },
  INVALID_CODE: { message: 'That code is wrong or has expired.', fields: { code: 'Wrong or expired code' } },
  OTP_HAS_EXPIRED: { message: 'That code has expired. Send a new one.', fields: { code: 'The code has expired' } },
  TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: {
    message: 'Too many wrong codes. Send a new one.',
    fields: { code: 'Too many tries: send a new code' },
  },
  INVALID_TWO_FACTOR_COOKIE: { message: 'This login attempt has expired. Please log in again.' },
  INVALID_TOKEN: { message: 'This link is invalid or has expired', fields: { token: 'Invalid or expired' } },
  TOKEN_EXPIRED: { message: 'This link is invalid or has expired', fields: { token: 'Invalid or expired' } },
  PASSWORD_TOO_SHORT: { message: 'Invalid password', fields: { password: 'Password must be at least 8 characters' } },
  PASSWORD_TOO_LONG: { message: 'Invalid password', fields: { password: 'Password must be at most 128 characters' } },
  PROVIDER_NOT_FOUND: { message: 'Google sign-in is not available right now. Use your e-mail and password instead.' },
}

const NETWORK = 'Cannot reach the AlgoLens server. Check your connection and try again.'

export function toAuthError(err: FetchError, overrides: Record<string, Shown> = {}): ApiError {
  const status = err.status ?? 0
  if (!status) return new ApiError(0, 'NETWORK_ERROR', NETWORK)
  const body = err.error ?? err
  const code = body.code ?? 'HTTP_ERROR'
  const shown = overrides[code] ?? MESSAGES[code]
  return new ApiError(
    status,
    code,
    shown?.message ?? body.message ?? err.statusText ?? 'Something went wrong. Please try again.',
    body.fields ?? shown?.fields,
  )
}

/** Awaits a Better Auth client call and returns its data, or throws an ApiError. */
export async function authCall<T>(
  request: Promise<{ data: T | null; error: FetchError | null }>,
  overrides?: Record<string, Shown>,
): Promise<T> {
  let result: { data: T | null; error: FetchError | null }
  try {
    result = await request
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', NETWORK)
  }
  if (result.error) throw toAuthError(result.error, overrides)
  return result.data as T
}
