import { AxiosError, type AxiosAdapter, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios'
import { API_URL, hasSession } from '../lib/api'

/*
 * A fake backend for unit tests. It answers both clients without touching the network:
 * - the axios client (lib/api.ts), as its adapter, so requests still run through the real
 *   interceptors (session ended on 401, error normalisation);
 * - the Better Auth client (lib/authClient.ts), as the global fetch.
 * Routes are written relative to /api/v1 for both:
 *
 *   const server = fakeServer(api)
 *   server.on('POST /auth/sign-in/email', () => [200, { twoFactorRedirect: true }])
 *   server.on('GET /courses', () => 'network')   // simulate a connection failure
 *
 * `auth` tells a handler whether the browser would send a session cookie (the client
 * believes it is signed in), standing in for the HTTP-only cookie.
 */

export type Reply = [status: number, body?: unknown] | 'network'
type Handler = (req: { body: unknown; auth: boolean; config?: InternalAxiosRequestConfig }) => Reply | Promise<Reply>

export function fakeServer(instance: AxiosInstance) {
  const handlers = new Map<string, Handler>()
  const calls: { route: string; auth: boolean; body: unknown }[] = []

  async function answer(route: string, body: unknown, config?: InternalAxiosRequestConfig) {
    const auth = hasSession()
    calls.push({ route, auth, body })
    const handler = handlers.get(route)
    return handler ? handler({ config, body, auth }) : ([404, { error: { code: 'NOT_FOUND', message: route } }] as Reply)
  }

  const adapter: AxiosAdapter = async (config) => {
    const route = `${config.method?.toUpperCase()} ${config.url}`
    const body: unknown = typeof config.data === 'string' ? JSON.parse(config.data) : config.data
    const reply = await answer(route, body, config)

    if (reply === 'network') {
      throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config)
    }
    const [status, data] = reply
    const response = { data, status, statusText: String(status), headers: {}, config }
    if (status >= 400) {
      throw new AxiosError(`Request failed with status code ${status}`, AxiosError.ERR_BAD_REQUEST, config, null, response)
    }
    return response
  }

  instance.defaults.adapter = adapter

  // The Better Auth client calls fetch with the full URL.
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init)
    const url = new URL(request.url)
    const path = url.pathname.slice(new URL(API_URL).pathname.length)
    const text = request.method === 'GET' ? '' : await request.text()
    const reply = await answer(`${request.method} ${path}${url.search}`, text ? JSON.parse(text) : undefined)
    if (reply === 'network') throw new TypeError('Failed to fetch')
    const [status, data] = reply
    return new Response(data === undefined ? null : JSON.stringify(data), {
      status,
      headers: { 'content-type': 'application/json' },
    })
  })

  return {
    on(route: string, handler: Handler) {
      handlers.set(route, handler)
      return this
    },
    calls,
    count: (route: string) => calls.filter((c) => c.route === route).length,
  }
}

export const fakeUser = {
  id: 'u1',
  full_name: 'Test Learner',
  email: 'learner@example.test',
  role: 'LEARNER',
  is_verified: true,
  has_password: true,
  google_linked: false,
  status: 'ACTIVE',
  theme: 'SYSTEM',
  animation_speed: 1,
  created_at: '2026-01-01T00:00:00.000Z',
} as const
