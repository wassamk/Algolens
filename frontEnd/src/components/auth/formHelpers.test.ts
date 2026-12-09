import { beforeEach, describe, expect, it, vi } from 'vitest'

const toastError = vi.hoisted(() => vi.fn())
vi.mock('react-hot-toast', () => ({ default: { error: toastError } }))

import { checkEmail, checkName, checkNewPassword, checkPasswordPresent, collectErrors } from './formHelpers'

describe('auth form checks', () => {
  beforeEach(() => toastError.mockClear())

  it('accepts names made of letters with single spaces, in any alphabet', () => {
    for (const name of ['Ali', 'Ayesha Khan', 'Zoë Ångström', '  Sara Ahmed  ']) expect(checkName(name)).toBeUndefined()
  })

  it('rejects empty names and names with anything but letters', () => {
    expect(checkName('   ')).toBe('Full name is required.')
    for (const name of ['John3', 'Ali_Khan', 'Anne-Marie', "O'Brien", 'Ali  Khan', 'Ali.']) {
      expect(checkName(name)).toMatch(/only contain letters/)
    }
    expect(checkName('A')).toMatch(/2 to 100/)
  })

  it('checks the e-mail format', () => {
    expect(checkEmail('')).toBe('E-mail is required.')
    for (const ok of ['name@example.com', 'a.b+c@uni.edu.pk']) expect(checkEmail(ok)).toBeUndefined()
    for (const bad of ['name', 'name@', 'name@site', 'na me@site.com', 'name@site.c', '@site.com']) {
      expect(checkEmail(bad)).toMatch(/valid e-mail/)
    }
  })

  it('checks passwords', () => {
    expect(checkPasswordPresent('')).toBe('Password is required.')
    expect(checkPasswordPresent('x')).toBeUndefined()
    expect(checkNewPassword('')).toBe('Password is required.')
    expect(checkNewPassword('abcdefgh')).toMatch(/letter and a digit/)
    expect(checkNewPassword('abcd1234')).toBeUndefined()
  })

  it('toasts the first error, or one summary when several fields are empty', () => {
    expect(collectErrors({ email: undefined })).toEqual({})
    expect(toastError).not.toHaveBeenCalled()

    collectErrors({ email: checkEmail('bad'), password: undefined })
    expect(toastError).toHaveBeenLastCalledWith(expect.stringMatching(/valid e-mail/), { id: 'form-check' })

    const errors = collectErrors({ email: checkEmail(''), password: checkPasswordPresent('') })
    expect(Object.keys(errors)).toEqual(['email', 'password'])
    expect(toastError).toHaveBeenLastCalledWith('Please fill in all the fields.', { id: 'form-check' })
  })
})
