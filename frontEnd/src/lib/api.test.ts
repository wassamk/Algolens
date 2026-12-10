import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeServer, fakeUser } from '../test/fakeServer'
import { api, ApiError, hasSession, onSessionChange, setSession } from './api'
import { authCall, authClient } from './authClient'

const ended = [401, { error: { code: 'UNAUTHORIZED', message: 'Your session has ended' } }] as const

let server: ReturnType<typeof fakeServer>

beforeEach(() => {
  setSession(null)
  server = fakeServer(api)
})

describe('error normalisation', () => {
  it('turns the backend error body into an ApiError', async () => {
    server.on('PATCH /me', () => [
      400,
      { error: { code: 'VALIDATION_ERROR', message: 'Invalid profile', fields: { full_name: 'Full name must be 2–100 characters' } } },
    ])
    const err = await api.patch('/me', {}).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err).toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Invalid profile',
      fields: { full_name: 'Full name must be 2–100 characters' },
    })
  })

  it('reports a missing response as NETWORK_ERROR', async () => {
    server.on('GET /courses', () => 'network')
    await expect(api.get('/courses')).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' })
  })
})

describe('session', () => {
  it('records who is signed in and notifies listeners', () => {
    const listener = vi.fn()
    const off = onSessionChange(listener)
    setSession({ user: fakeUser })
    off()

    expect(hasSession()).toBe(true)
    expect(listener).toHaveBeenCalledWith({ user: fakeUser })
  })
})

describe('session ended on the server (401)', () => {
  it('becomes a guest and retries a GET once as that guest', async () => {
    setSession({ user: fakeUser })
    const listener = vi.fn()
    onSessionChange(listener)
    server.on('GET /courses', ({ auth }) => (auth ? [...ended] : [200, { courses: [] }]))

    const res = await api.get<{ courses: unknown[] }>('/courses')

    expect(res.data.courses).toEqual([])
    expect(hasSession()).toBe(false)
    expect(listener).toHaveBeenLastCalledWith(null)
    expect(server.calls.map((c) => [c.route, c.auth])).toEqual([
      ['GET /courses', true],
      ['GET /courses', false],
    ])
  })

  it('does not repeat other requests', async () => {
    setSession({ user: fakeUser })
    server.on('PATCH /me', () => [...ended])

    await expect(api.patch('/me', { theme: 'DARK' })).rejects.toMatchObject({ status: 401 })
    expect(hasSession()).toBe(false)
    expect(server.count('PATCH /me')).toBe(1)
  })

  it('keeps the session on ACCOUNT_REQUIRED (an answer about the content, not the session)', async () => {
    setSession({ user: fakeUser })
    server.on('GET /algorithms/heap-sort', () => [
      401,
      { error: { code: 'ACCOUNT_REQUIRED', message: 'Log in with an AlgoLens account to open this algorithm' } },
    ])
    await expect(api.get('/algorithms/heap-sort')).rejects.toMatchObject({ code: 'ACCOUNT_REQUIRED' })
    expect(hasSession()).toBe(true)
  })

  it('does nothing special for guests', async () => {
    server.on('GET /me', () => [401, { error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }])
    await expect(api.get('/me')).rejects.toMatchObject({ status: 401 })
    expect(server.count('GET /me')).toBe(1)
  })

  it('keeps the session through a network error', async () => {
    setSession({ user: fakeUser })
    server.on('GET /me', () => 'network')
    await expect(api.get('/me')).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
    expect(hasSession()).toBe(true)
  })
})

describe('Better Auth calls (authCall)', () => {
  it('returns the data of a successful call', async () => {
    server.on('POST /auth/two-factor/send-otp', () => [200, { status: true }])
    await expect(authCall(authClient.twoFactor.sendOtp())).resolves.toEqual({ status: true })
  })

  it('turns a Better Auth error into an ApiError in the words of the forms', async () => {
    server.on('POST /auth/two-factor/verify-otp', () => [401, { code: 'INVALID_CODE', message: 'Invalid code' }])
    const err = await authCall(authClient.twoFactor.verifyOtp({ code: '000000' })).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err).toMatchObject({
      status: 401,
      code: 'INVALID_CODE',
      message: 'That code is wrong or has expired.',
      fields: { code: 'Wrong or expired code' },
    })
  })

  it('keeps the field messages the server sends', async () => {
    server.on('POST /auth/sign-up/email', () => [
      400,
      { code: 'VALIDATION_ERROR', message: 'Invalid registration details', fields: { full_name: 'Full name can only contain letters and spaces' } },
    ])
    await expect(
      authCall(authClient.signUp.email({ name: 'R2D2', email: 'a@example.test', password: 'secret123' })),
    ).rejects.toMatchObject({ status: 400, fields: { full_name: 'Full name can only contain letters and spaces' } })
  })

  it('reads the Express error shape too (rate limits, MAIL_FAILED from the API)', async () => {
    server.on('POST /auth/sign-in/email', () => [429, { error: { code: 'RATE_LIMITED', message: 'Too many requests, please try again later' } }])
    await expect(authCall(authClient.signIn.email({ email: 'a@example.test', password: 'x' }))).rejects.toMatchObject({
      status: 429,
      code: 'RATE_LIMITED',
      message: 'Too many requests, please try again later',
    })
  })

  it('reports an unreachable server as NETWORK_ERROR', async () => {
    server.on('POST /auth/sign-out', () => 'network')
    await expect(authCall(authClient.signOut())).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' })
  })
})
