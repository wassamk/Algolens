import { AxiosError, AxiosHeaders, type AxiosAdapter, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios'

/*
 * A fake backend for unit tests. It is installed as the axios adapter, so requests
 * still run through the real interceptors (auth header, refresh on 401, error
 * normalisation) but never touch the network.
 *
 *   const server = fakeServer(api)
 *   server.on('POST /auth/refresh', () => [200, { access_token: 't', user }])
 *   server.on('GET /courses', () => 'network')   // simulate a connection failure
 */

export type Reply = [status: number, body?: unknown] | 'network'
type Handler = (req: { config: InternalAxiosRequestConfig; body: unknown; auth: string | null }) => Reply | Promise<Reply>

export function fakeServer(instance: AxiosInstance) {
  const handlers = new Map<string, Handler>()
  const calls: { route: string; auth: string | null; body: unknown }[] = []

  const adapter: AxiosAdapter = async (config) => {
    const route = `${config.method?.toUpperCase()} ${config.url}`
    const auth = AxiosHeaders.from(config.headers).get('Authorization')
    const authValue = typeof auth === 'string' ? auth : null
    const body: unknown = typeof config.data === 'string' ? JSON.parse(config.data) : config.data
    calls.push({ route, auth: authValue, body })

    const handler = handlers.get(route)
    const reply: Reply = handler ? await handler({ config, body, auth: authValue }) : [404, { error: { code: 'NOT_FOUND', message: route } }]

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
