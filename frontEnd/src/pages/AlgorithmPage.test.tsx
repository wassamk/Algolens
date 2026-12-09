import { act, cleanup, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { api, setSession } from '../lib/api'
import { fakeServer, fakeUser } from '../test/fakeServer'
import { AlgorithmPage } from './AlgorithmPage'

let server: ReturnType<typeof fakeServer>

beforeEach(() => {
  setSession(null)
  server = fakeServer(api)
})
afterEach(cleanup)

const open = (guest: boolean) => [200, { access: { guest, custom_input: !guest } }] as const
const accountRequired = [401, { error: { code: 'ACCOUNT_REQUIRED', message: 'Log in with an AlgoLens account to open this algorithm' } }] as const

function renderAt(slug: string) {
  const router = createMemoryRouter([{ path: '/algorithms/:slug', element: <AlgorithmPage /> }], {
    initialEntries: [`/algorithms/${slug}`],
  })
  render(<RouterProvider router={router} />)
}

const visualiser = () => screen.queryByRole('heading', { name: 'Visualiser' })

describe('AlgorithmPage access', () => {
  it('locks an account-only algorithm for a guest', async () => {
    server.on('GET /algorithms/cocktail-sort', () => [...accountRequired])
    renderAt('cocktail-sort')
    expect(await screen.findByRole('heading', { name: 'Log in to open cocktail sort' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Log in' }).getAttribute('href')).toBe('/login?next=%2Falgorithms%2Fcocktail-sort')
    expect(visualiser()).toBeNull()
    expect(screen.queryByRole('heading', { name: 'How it works' })).toBeNull()
  })

  it('opens a guest algorithm for a guest, with examples only', async () => {
    server.on('GET /algorithms/bubble-sort', () => [...open(true)])
    renderAt('bubble-sort')
    expect(await screen.findByRole('heading', { name: 'Visualiser' })).toBeTruthy()
    expect(screen.queryByLabelText('Your numbers')).toBeNull()
  })

  it('falls back on the module when the catalogue does not list the algorithm yet', async () => {
    // No handler: the fake server answers 404, like an unseeded database.
    renderAt('binary-search-tree')
    expect(await screen.findByRole('heading', { name: 'Log in to open binary search tree' })).toBeTruthy()
    cleanup()
    renderAt('binary-search')
    expect(await screen.findByRole('heading', { name: 'Visualiser' })).toBeTruthy()
  })

  it('opens everything for a signed-in user, and hides it again when the session ends', async () => {
    setSession({ access_token: 'token-1', user: fakeUser })
    server.on('GET /algorithms/counting-sort', ({ auth }) => (auth ? [...open(false)] : [...accountRequired]))
    renderAt('counting-sort')
    expect(await screen.findByRole('heading', { name: 'Visualiser' })).toBeTruthy()
    expect(screen.getByLabelText('Your numbers')).toBeTruthy()

    // For example a logout in another tab: the store turns guest and the page re-checks.
    act(() => setSession(null))
    expect(visualiser()).toBeNull()
    expect(await screen.findByRole('heading', { name: 'Log in to open counting sort' })).toBeTruthy()
  })
})
