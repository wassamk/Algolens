import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '../../stores/authStore'
import { fakeUser } from '../../test/fakeServer'
import { Hero } from './Hero'

// The animated background is not under test here.
vi.mock('./HeroBackdrop', () => ({ HeroBackdrop: () => null }))

afterEach(() => {
  cleanup()
  useAuthStore.setState({ user: null, status: 'unknown' })
})

const buttonsRow = () => screen.getByRole('heading', { level: 1 }).nextElementSibling as HTMLElement

describe('hero', () => {
  it('shows only the heading as text', () => {
    useAuthStore.setState({ status: 'guest' })
    render(<Hero />)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Watch every step, not just the answer')
    expect(document.querySelectorAll('p')).toHaveLength(0)
  })

  it('keeps the buttons invisible until the session check finishes, so "Start learning" never flashes', () => {
    useAuthStore.setState({ status: 'unknown' })
    render(<Hero />)
    expect(buttonsRow().className).toContain('invisible')

    act(() => useAuthStore.setState({ user: fakeUser, status: 'authenticated' }))
    expect(buttonsRow().className).not.toContain('invisible')
    expect(screen.queryByText('Start learning')).toBeNull()
  })

  it('offers "Start learning" to guests', () => {
    useAuthStore.setState({ status: 'guest' })
    render(<Hero />)
    expect(buttonsRow().className).not.toContain('invisible')
    expect(screen.getByText('Start learning')).toBeTruthy()
  })
})
