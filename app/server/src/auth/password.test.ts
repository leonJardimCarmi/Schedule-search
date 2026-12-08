import { describe, expect, it } from 'vitest'
import { hashPassword, MAX_PASSWORD_LENGTH, passwordProblem, SCRYPT_COST, verifyPassword } from './password.ts'
import { FAST_SCRYPT } from './test/signUp.ts'

describe('hashPassword and verifyPassword', () => {
  it('knows the right password, and not another', async () => {
    const stored = await hashPassword('a long enough password', FAST_SCRYPT)
    expect(await verifyPassword('a long enough password', stored)).toBe(true)
    expect(await verifyPassword('a long enough passworD', stored)).toBe(false)
  })

  it('keeps no trace of the password, and salts each hash', async () => {
    const one = await hashPassword('a long enough password', FAST_SCRYPT)
    const two = await hashPassword('a long enough password', FAST_SCRYPT)
    expect(one).not.toContain('password')
    expect(one).not.toBe(two)
    expect(one).toMatch(/^scrypt\$1024\$8\$1\$/)
  })

  it('takes the same password however its letters were typed (NFKC)', async () => {
    const stored = await hashPassword('café au lait', FAST_SCRYPT)
    expect(await verifyPassword('café au lait', stored)).toBe(true)
  })

  it('works at the real cost', async () => {
    const stored = await hashPassword('a long enough password')
    expect(stored).toMatch(new RegExp(`^scrypt\\$${SCRYPT_COST.N}\\$`))
    expect(await verifyPassword('a long enough password', stored)).toBe(true)
  })

  it('a stored value that is not a hash matches nothing', async () => {
    expect(await verifyPassword('anything at all', 'not a hash')).toBe(false)
  })
})

describe('passwordProblem', () => {
  it('accepts a password of 8 characters or more', () => {
    expect(passwordProblem('kfar-saba7')).toBeNull()
  })

  it('refuses one shorter than 8 characters', () => {
    expect(passwordProblem('kfar-s7')).toBe('tooShort')
  })

  it('counts characters, not code units: Hebrew and emoji are one each', () => {
    expect(passwordProblem('שלוםשלום')).toBeNull()
    expect(passwordProblem('\u{1F600}'.repeat(7))).toBe('tooShort')
  })

  it('refuses one longer than the limit', () => {
    expect(passwordProblem('x'.repeat(MAX_PASSWORD_LENGTH) + 'y')).toBe('tooLong')
  })

  it('refuses a password everyone uses, in any letter case', () => {
    expect(passwordProblem('12345678')).toBe('common')
    expect(passwordProblem('PassWord1')).toBe('common')
    expect(passwordProblem('zzzzzzzzzz')).toBe('common')
  })

  it('refuses the email, or the part before the @', () => {
    expect(passwordProblem('dana.cohen', 'Dana.Cohen@example.com')).toBe('likeEmail')
    expect(passwordProblem('dana.cohen@example.com', 'dana.cohen@example.com')).toBe('likeEmail')
  })
})
