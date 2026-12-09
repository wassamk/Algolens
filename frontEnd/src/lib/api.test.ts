import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeServer, fakeUser } from '../test/fakeServer'
import { api, ApiError, getAccessToken, onSessionChange, refreshSession, setSession } from './api'

const unauthorized = [401, { error: { code: 'UNAUTHORIZED', message: 'Invalid or expired access token' } }] as const

let server: ReturnType<typeof fakeServer>

beforeEach(() => {
  setSession(null)
  server = fakeServer(api)
})

describe('error normalisation', () => {
  it('turns the backend error body into an ApiError', async () => {
    server.on('POST /auth/register', () => [
      400,
      { error: { code: 'VALIDATION_ERROR', message: 'Invalid registration details', fields: { email: 'Enter a valid e-mail address' } } },
    ])
    const err = await api.post('/auth/register', {}).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err).toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Invalid registration details',
      fields: { email: 'Enter a valid e-mail address' },
    })
  })

  it('reports a missing response as NETWORK_ERROR', async () => {
    server.on('GET /courses', () => 'network')
    await expect(api.get('/courses')).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' })
  })
})

describe('session', () => {
  it('sends the access token as a bearer header and notifies listeners', async () => {
    const listener = vi.fn()
    const off = onSessionChange(listener)
    setSession({ access_token: 'abc', user: fakeUser })
    off()

    server.on('GET /me', () => [200, { user: fakeUser }])
    await api.get('/me')

    expect(server.calls[0].auth).toBe('Bearer abc')
    expect(listener).toHaveBeenCalledWith({ access_token: 'abc', user: fakeUser })
    expect(getAccessToken()).toBe('abc')
  })

  it('sends no Authorization header for guests', async () => {
    server.on('GET /courses', () => [200, { courses: [] }])
    await api.get('/courses')
    expect(server.calls[0].auth).toBeNull()
  })
})

describe('refresh on 401', () => {
  it('refreshes once and retries with the new token', async () => {
    setSession({ access_token: 'expired', user: fakeUser })
    server
      .on('POST /auth/refresh', () => [200, { access_token: 'fresh', user: fakeUser }])
      .on('GET /me', ({ auth }) => (auth === 'Bearer fresh' ? [200, { user: fakeUser }] : [...unauthorized]))

    const res = await api.get<{ user: typeof fakeUser }>('/me')

    expect(res.data.user.email).toBe(fakeUser.email)
    expect(server.count('POST /auth/refresh')).toBe(1)
    expect(server.calls.map((c) => c.route)).toEqual(['GET /me', 'POST /auth/refresh', 'GET /me'])
    expect(getAccessToken()).toBe('fresh')
  })

  it('shares one refresh between concurrent 401s', async () => {
    setSession({ access_token: 'expired', user: fakeUser })
    server
      .on('POST /auth/refresh', async () => {
        await new Promise((r) => setTimeout(r, 10))
        return [200, { access_token: 'fresh', user: fakeUser }]
      })
      .on('GET /me', ({ auth }) => (auth === 'Bearer fresh' ? [200, { user: fakeUser }] : [...unauthorized]))
      .on('GET /me/bookmarks', ({ auth }) => (auth === 'Bearer fresh' ? [200, { bookmarks: [] }] : [...unauthorized]))

    await Promise.all([api.get('/me'), api.get('/me/bookmarks'), api.get('/me')])

    expect(server.count('POST /auth/refresh')).toBe(1)
  })

  it('does not retry ACCOUNT_REQUIRED (a guest opening a locked algorithm)', async () => {
    setSession({ access_token: 'valid', user: fakeUser })
    server.on('GET /algorithms/heap-sort', () => [
      401,
      { error: { code: 'ACCOUNT_REQUIRED', message: 'Log in with an AlgoLens account to open this algorithm' } },
    ])
    await expect(api.get('/algorithms/heap-sort')).rejects.toMatchObject({ code: 'ACCOUNT_REQUIRED' })
    expect(server.count('POST /auth/refresh')).toBe(0)
  })

  it('does not try to refresh for guests', async () => {
    server.on('GET /me', () => [...unauthorized])
    await expect(api.get('/me')).rejects.toMatchObject({ status: 401 })
    expect(server.count('POST /auth/refresh')).toBe(0)
  })

  it('ends the session when the refresh cookie is rejected, and rethrows the original error', async () => {
    setSession({ access_token: 'expired', user: fakeUser })
    const listener = vi.fn()
    onSessionChange(listener)
    server
      .on('POST /auth/refresh', () => [401, { error: { code: 'UNAUTHORIZED', message: 'Session expired, please log in again' } }])
      .on('GET /me', () => [...unauthorized])

    await expect(api.get('/me')).rejects.toMatchObject({ status: 401, message: 'Invalid or expired access token' })
    expect(getAccessToken()).toBeNull()
    expect(listener).toHaveBeenLastCalledWith(null)
  })

  it('keeps the session when the refresh fails because the server is unreachable', async () => {
    setSession({ access_token: 'expired', user: fakeUser })
    server.on('POST /auth/refresh', () => 'network')

    await expect(refreshSession()).resolves.toBeNull()
    expect(getAccessToken()).toBe('expired')
  })
})
