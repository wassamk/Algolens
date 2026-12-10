import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeServer, fakeUser } from '../test/fakeServer'

// Each test loads fresh copies of the store and the API client, so module state
// (who is signed in, the init() guard and listeners) never leaks between tests.
async function setup() {
  vi.resetModules()
  const { api } = await import('../lib/api')
  const { useAuthStore } = await import('./authStore')
  const server = fakeServer(api)
  return { api, useAuthStore, server }
}

const me = [200, { user: fakeUser }] as const
const noSession = [401, { error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }] as const
const ok = [200, { status: true }] as const

/** A server where the password and code `123456` are right; GET /me answers once signed in. */
function loginServer(server: Awaited<ReturnType<typeof setup>>['server']) {
  let signedIn = false
  return server
    .on('POST /auth/sign-in/email', () => [200, { twoFactorRedirect: true, twoFactorMethods: ['otp'] }])
    .on('POST /auth/two-factor/send-otp', () => [...ok])
    .on('POST /auth/two-factor/verify-otp', ({ body }) => {
      if ((body as { code: string }).code !== '123456') return [401, { code: 'INVALID_CODE', message: 'Invalid code' }]
      signedIn = true
      return [200, { token: 't', user: {} }]
    })
    .on('GET /me', () => (signedIn ? [...me] : [...noSession]))
}

async function signIn(store: Awaited<ReturnType<typeof setup>>['useAuthStore']) {
  await store.getState().login(fakeUser.email, 'pw')
  await store.getState().verifyTwoFactor('123456')
}

describe('authStore', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('starts as unknown, then restores the session the cookie names', async () => {
    const { useAuthStore, server } = await setup()
    server.on('GET /me', () => [...me])

    expect(useAuthStore.getState().status).toBe('unknown')
    await useAuthStore.getState().init()

    expect(useAuthStore.getState()).toMatchObject({ status: 'authenticated', user: { email: fakeUser.email } })
  })

  it('becomes guest when there is no valid session cookie', async () => {
    const { useAuthStore, server } = await setup()
    server.on('GET /me', () => [...noSession])

    await useAuthStore.getState().init()

    expect(useAuthStore.getState()).toMatchObject({ status: 'guest', user: null })
  })

  it('becomes guest when the server is unreachable, so the header is never stuck', async () => {
    const { useAuthStore, server } = await setup()
    server.on('GET /me', () => 'network')

    await useAuthStore.getState().init()

    expect(useAuthStore.getState().status).toBe('guest')
  })

  it('asks the server only once when init() is called repeatedly (StrictMode)', async () => {
    const { useAuthStore, server } = await setup()
    server.on('GET /me', () => [...me])

    await Promise.all([useAuthStore.getState().init(), useAuthStore.getState().init()])
    await useAuthStore.getState().init()

    expect(server.count('GET /me')).toBe(1)
  })

  it('a right password e-mails the login code; only the code starts the session', async () => {
    const { useAuthStore, server } = await setup()
    loginServer(server)

    const result = await useAuthStore.getState().login(fakeUser.email, 'correct horse')
    expect(result).toEqual({ kind: 'two_factor', message: 'We e-mailed you a 6-digit code.' })
    expect(server.calls[0]).toMatchObject({ route: 'POST /auth/sign-in/email', body: { email: fakeUser.email, password: 'correct horse' } })
    expect(server.count('POST /auth/two-factor/send-otp')).toBe(1)
    expect(useAuthStore.getState().status).toBe('unknown')

    await expect(useAuthStore.getState().verifyTwoFactor('000000')).rejects.toMatchObject({
      code: 'INVALID_CODE',
      fields: { code: 'Wrong or expired code' },
    })
    await useAuthStore.getState().verifyTwoFactor('123456')
    expect(useAuthStore.getState()).toMatchObject({ status: 'authenticated', user: { id: fakeUser.id } })
  })

  it('reports a wrong password in the words of the form', async () => {
    const { useAuthStore, server } = await setup()
    server.on('POST /auth/sign-in/email', () => [401, { code: 'INVALID_EMAIL_OR_PASSWORD', message: 'Invalid email or password' }])

    await expect(useAuthStore.getState().login(fakeUser.email, 'nope')).rejects.toMatchObject({
      status: 401,
      message: 'Invalid e-mail or password',
    })
    expect(server.count('POST /auth/two-factor/send-otp')).toBe(0)
  })

  it('logs out locally even if the server call fails', async () => {
    const { useAuthStore, server } = await setup()
    loginServer(server).on('POST /auth/sign-out', () => 'network')
    await signIn(useAuthStore)

    await useAuthStore.getState().logout().catch(() => undefined)

    expect(useAuthStore.getState()).toMatchObject({ status: 'guest', user: null })
  })

  it('stores the updated profile from PATCH /me', async () => {
    const { useAuthStore, server } = await setup()
    loginServer(server).on('PATCH /me', ({ body }) => [200, { user: { ...fakeUser, ...(body as object) } }])
    await signIn(useAuthStore)

    await useAuthStore.getState().updateProfile({ animation_speed: 2 })

    expect(useAuthStore.getState().user?.animation_speed).toBe(2)
  })

  it('signs out when any request finds the session ended', async () => {
    const { api, useAuthStore, server } = await setup()
    loginServer(server).on('GET /me/runs', () => [401, { error: { code: 'UNAUTHORIZED', message: 'Your session has ended' } }])
    await signIn(useAuthStore)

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
    server.on('GET /me', () => [...me]).on('POST /auth/sign-out', () => [...ok])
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
    server.on('GET /me', () => [...me])
    await useAuthStore.getState().init()
    expect(useAuthStore.getState().status).toBe('authenticated')

    const tab = otherTab()
    tab.postMessage({ type: 'logout' })
    await vi.waitFor(() => expect(useAuthStore.getState()).toMatchObject({ status: 'guest', user: null }))
    tab.close()
  })

  it('picks up the session when another tab logs in', async () => {
    const { useAuthStore, server } = await setup()
    server.on('GET /me', () => [...noSession])
    await useAuthStore.getState().init()
    expect(useAuthStore.getState().status).toBe('guest')

    server.on('GET /me', () => [...me])
    const tab = otherTab()
    tab.postMessage({ type: 'login' })
    await vi.waitFor(() => expect(useAuthStore.getState().status).toBe('authenticated'))
    tab.close()
  })

  it('checkSession signs out when the server says the session has ended', async () => {
    const { useAuthStore, server } = await setup()
    server.on('GET /me', () => [...me])
    await useAuthStore.getState().init()

    // Logged out elsewhere: the session row is gone, so the cookie no longer works.
    server.on('GET /me', () => [...ended])
    await useAuthStore.getState().checkSession()

    expect(useAuthStore.getState()).toMatchObject({ status: 'guest', user: null })
  })

  it('checkSession keeps the session through a network error', async () => {
    const { useAuthStore, server } = await setup()
    server.on('GET /me', () => [...me])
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
    first.server.on('GET /me', () => [...me]).on('POST /auth/sign-out', () => 'network')
    await first.useAuthStore.getState().init()
    await first.useAuthStore.getState().logout()
    expect(first.useAuthStore.getState().status).toBe('guest')

    // Next page load (for example a verification link opened in a new tab): server is back.
    const next = await setup()
    next.server.on('POST /auth/sign-out', () => [...ok]).on('GET /me', () => [...me])
    await next.useAuthStore.getState().init()

    expect(next.server.count('POST /auth/sign-out')).toBe(1)
    expect(next.server.calls.map((c) => c.route)).toEqual(['POST /auth/sign-out', 'GET /me'])
  })

  it('stays a guest without touching the old session while the logout still fails', async () => {
    localStorage.setItem('algolens-logout-pending', '1')
    const { useAuthStore, server } = await setup()
    server.on('POST /auth/sign-out', () => 'network').on('GET /me', () => [...me])
    await useAuthStore.getState().init()

    expect(useAuthStore.getState().status).toBe('guest')
    expect(server.count('GET /me')).toBe(0)
  })
})
