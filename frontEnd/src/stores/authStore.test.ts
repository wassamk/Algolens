import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeServer, fakeUser } from '../test/fakeServer'

// Each test loads fresh copies of the store and the API client, so module state
// (the in-memory token, init() guard and listeners) never leaks between tests.
async function setup() {
  vi.resetModules()
  const { api } = await import('../lib/api')
  const { useAuthStore } = await import('./authStore')
  const server = fakeServer(api)
  return { api, useAuthStore, server }
}

const session = { access_token: 'token-1', user: fakeUser }

describe('authStore', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('starts as unknown, then restores the session from the refresh cookie', async () => {
    const { useAuthStore, server } = await setup()
    server.on('POST /auth/refresh', () => [200, session])

    expect(useAuthStore.getState().status).toBe('unknown')
    await useAuthStore.getState().init()

    expect(useAuthStore.getState()).toMatchObject({ status: 'authenticated', user: { email: fakeUser.email } })
  })

  it('becomes guest when there is no valid refresh cookie', async () => {
    const { useAuthStore, server } = await setup()
    server.on('POST /auth/refresh', () => [401, { error: { code: 'UNAUTHORIZED', message: 'Session expired' } }])

    await useAuthStore.getState().init()

    expect(useAuthStore.getState()).toMatchObject({ status: 'guest', user: null })
  })

  it('becomes guest when the server is unreachable, so the header is never stuck', async () => {
    const { useAuthStore, server } = await setup()
    server.on('POST /auth/refresh', () => 'network')

    await useAuthStore.getState().init()

    expect(useAuthStore.getState().status).toBe('guest')
  })

  it('refreshes only once when init() is called repeatedly (StrictMode)', async () => {
    const { useAuthStore, server } = await setup()
    server.on('POST /auth/refresh', () => [200, session])

    await Promise.all([useAuthStore.getState().init(), useAuthStore.getState().init()])
    await useAuthStore.getState().init()

    expect(server.count('POST /auth/refresh')).toBe(1)
  })

  it('signs in with e-mail and password', async () => {
    const { useAuthStore, server } = await setup()
    server.on('POST /auth/login', () => [200, session])

    const result = await useAuthStore.getState().login(fakeUser.email, 'correct horse')

    expect(result).toEqual({ kind: 'signed_in', user: fakeUser })
    expect(useAuthStore.getState().status).toBe('authenticated')
    expect(server.calls[0].body).toEqual({ email: fakeUser.email, password: 'correct horse' })
  })

  it('waits for the e-mailed code when two-step login is on', async () => {
    const { useAuthStore, server } = await setup()
    server
      .on('POST /auth/login', () => [200, { two_factor_required: true, challenge_token: 'ch-1', message: 'We e-mailed you a 6-digit code.' }])
      .on('POST /auth/2fa/verify', ({ body }) =>
        (body as { code: string }).code === '123456' ? [200, session] : [401, { error: { code: 'INVALID_CODE', message: 'Wrong' } }],
      )

    const result = await useAuthStore.getState().login(fakeUser.email, 'pw')
    expect(result).toMatchObject({ kind: 'two_factor', challengeToken: 'ch-1' })
    expect(useAuthStore.getState().status).toBe('unknown')

    await expect(useAuthStore.getState().verifyTwoFactor('ch-1', '000000')).rejects.toMatchObject({ code: 'INVALID_CODE' })
    await useAuthStore.getState().verifyTwoFactor('ch-1', '123456')
    expect(useAuthStore.getState()).toMatchObject({ status: 'authenticated', user: { id: fakeUser.id } })
  })

  it('logs out locally even if the server call fails', async () => {
    const { useAuthStore, server } = await setup()
    server.on('POST /auth/login', () => [200, session]).on('POST /auth/logout', () => 'network')
    await useAuthStore.getState().login(fakeUser.email, 'pw')

    await useAuthStore.getState().logout().catch(() => undefined)

    expect(useAuthStore.getState()).toMatchObject({ status: 'guest', user: null })
  })

  it('stores the updated profile from PATCH /me', async () => {
    const { useAuthStore, server } = await setup()
    server
      .on('POST /auth/login', () => [200, session])
      .on('PATCH /me', ({ body }) => [200, { user: { ...fakeUser, ...(body as object) } }])
    await useAuthStore.getState().login(fakeUser.email, 'pw')

    await useAuthStore.getState().updateProfile({ animation_speed: 2 })

    expect(useAuthStore.getState().user?.animation_speed).toBe(2)
  })

  it('signs out when a background refresh is rejected', async () => {
    const { api, useAuthStore, server } = await setup()
    server
      .on('POST /auth/login', () => [200, session])
      .on('GET /me/runs', () => [401, { error: { code: 'UNAUTHORIZED', message: 'Invalid or expired access token' } }])
      .on('POST /auth/refresh', () => [401, { error: { code: 'UNAUTHORIZED', message: 'Session expired' } }])
    await useAuthStore.getState().login(fakeUser.email, 'pw')

    await api.get('/me/runs').catch(() => undefined)

    expect(useAuthStore.getState()).toMatchObject({ status: 'guest', user: null })
  })
})

describe('authStore across tabs', () => {
  const ended = [401, { error: { code: 'UNAUTHORIZED', message: 'Your session has ended' } }] as const
  /** Stands in for another tab: same channel name, different BroadcastChannel object. */
  const otherTab = () => new BroadcastChannel('algolens-auth')
  const nextMessage = (tab: BroadcastChannel) =>
    new Promise<unknown>((resolve) => tab.addEventListener('message', (e) => resolve(e.data), { once: true }))

  beforeEach(() => {
    vi.resetModules()
  })

  it('tells the other tabs when it logs out', async () => {
    const { useAuthStore, server } = await setup()
    server.on('POST /auth/refresh', () => [200, session]).on('POST /auth/logout', () => [204])
    await useAuthStore.getState().init()
    const tab = otherTab()
    const message = nextMessage(tab)

    await useAuthStore.getState().logout()

    expect(await message).toEqual({ type: 'logout' })
    expect(useAuthStore.getState().status).toBe('guest')
    tab.close()
  })

  it('signs out when another tab logs out', async () => {
    const { useAuthStore, server } = await setup()
    server.on('POST /auth/refresh', () => [200, session])
    await useAuthStore.getState().init()
    expect(useAuthStore.getState().status).toBe('authenticated')

    const tab = otherTab()
    tab.postMessage({ type: 'logout' })
    await vi.waitFor(() => expect(useAuthStore.getState()).toMatchObject({ status: 'guest', user: null }))
    tab.close()
  })

  it('picks up the session when another tab logs in', async () => {
    const { useAuthStore, server } = await setup()
    server.on('POST /auth/refresh', () => [401, { error: { code: 'UNAUTHORIZED', message: 'Session expired' } }])
    await useAuthStore.getState().init()
    expect(useAuthStore.getState().status).toBe('guest')

    server.on('POST /auth/refresh', () => [200, session])
    const tab = otherTab()
    tab.postMessage({ type: 'login' })
    await vi.waitFor(() => expect(useAuthStore.getState().status).toBe('authenticated'))
    tab.close()
  })

  it('checkSession signs out when the server says the session has ended', async () => {
    const { useAuthStore, server } = await setup()
    server.on('POST /auth/refresh', () => [200, session])
    await useAuthStore.getState().init()

    // Logged out elsewhere: the access token is refused and the refresh cookie is gone.
    server.on('GET /me', () => [...ended]).on('POST /auth/refresh', () => [401, { error: { code: 'UNAUTHORIZED', message: 'Session expired' } }])
    await useAuthStore.getState().checkSession()

    expect(useAuthStore.getState()).toMatchObject({ status: 'guest', user: null })
  })

  it('checkSession keeps the session through a network error', async () => {
    const { useAuthStore, server } = await setup()
    server.on('POST /auth/refresh', () => [200, session])
    await useAuthStore.getState().init()

    server.on('GET /me', () => 'network')
    await useAuthStore.getState().checkSession()

    expect(useAuthStore.getState().status).toBe('authenticated')
  })
})

describe('authStore logout that never reached the server', () => {
  beforeEach(() => {
    vi.resetModules()
    localStorage.clear()
  })

  it('remembers the failed logout and finishes it before restoring any session', async () => {
    const first = await setup()
    first.server.on('POST /auth/refresh', () => [200, session]).on('POST /auth/logout', () => 'network')
    await first.useAuthStore.getState().init()
    await first.useAuthStore.getState().logout()
    expect(first.useAuthStore.getState().status).toBe('guest')

    // Next page load (for example a verification link opened in a new tab): server is back.
    const next = await setup()
    next.server.on('POST /auth/logout', () => [204]).on('POST /auth/refresh', () => [200, session])
    await next.useAuthStore.getState().init()

    expect(next.server.count('POST /auth/logout')).toBe(1)
    expect(next.server.calls.map((c) => c.route)).toEqual(['POST /auth/logout', 'POST /auth/refresh'])
  })

  it('stays a guest without touching the old session while the logout still fails', async () => {
    localStorage.setItem('algolens-logout-pending', '1')
    const { useAuthStore, server } = await setup()
    server.on('POST /auth/logout', () => 'network').on('POST /auth/refresh', () => [200, session])
    await useAuthStore.getState().init()

    expect(useAuthStore.getState().status).toBe('guest')
    expect(server.count('POST /auth/refresh')).toBe(0)
  })
})
