import { cleanup, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { api, setSession } from '../lib/api'
import { fakeServer, fakeUser } from '../test/fakeServer'
import { VerifyEmailPage } from './VerifyEmailPage'

let server: ReturnType<typeof fakeServer>

beforeEach(() => {
  setSession(null)
  server = fakeServer(api)
})
afterEach(cleanup)

function renderAt(url: string) {
  const router = createMemoryRouter([{ path: '/verify-email', element: <VerifyEmailPage /> }], { initialEntries: [url] })
  render(<RouterProvider router={router} />)
}

describe('VerifyEmailPage', () => {
  it('sends the token once and shows success', async () => {
    server.on('POST /auth/verify-email', ({ body }) =>
      (body as { token: string }).token === 'good' ? [200, { message: 'E-mail verified. You can now log in.' }] : [400],
    )
    renderAt('/verify-email?token=good')
    expect(await screen.findByText('E-mail verified. You can now log in.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Log in' })).toBeTruthy()
    expect(server.count('POST /auth/verify-email')).toBe(1)
  })

  it('shows the error and a resend form for an expired link', async () => {
    server.on('POST /auth/verify-email', () => [
      400,
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'This verification link is invalid or has expired',
          fields: { token: 'Invalid or expired' },
        },
      },
    ])
    renderAt('/verify-email?token=old')
    expect(await screen.findByText('This verification link is invalid or has expired')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Send a new link' })).toBeTruthy()
  })

  it('does not call the server without a token', () => {
    renderAt('/verify-email')
    expect(screen.getByText('This link has no verification token.')).toBeTruthy()
    expect(server.count('POST /auth/verify-email')).toBe(0)
  })

  it('says so when the link belongs to another account than the signed-in one', async () => {
    setSession({ access_token: 'token-1', user: fakeUser })
    server.on('POST /auth/verify-email', () => [200, { message: 'E-mail verified. You can now log in.', email: 'new@example.test' }])
    renderAt('/verify-email?token=good')
    expect(await screen.findByText(/new@example.test is verified\. This browser is still signed in as learner@example.test/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Log out and log in as new@example.test' })).toBeTruthy()
    expect(server.count('GET /me')).toBe(0)
  })
})
