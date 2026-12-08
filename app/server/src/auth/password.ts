// Passwords (A22). A password is never kept: only scrypt's one-way hash, with
// a random salt of its own, so the same password gives a different hash for
// every person, and a copy of the database does not tell what anyone typed.
// Nobody can see another person's password, not the owner and not us.
import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto'
import type { PasswordProblem } from '@schedule-search/shared'
import { COMMON_PASSWORDS } from './commonPasswords.ts'

export const MIN_PASSWORD_LENGTH = 8
/** Long enough for any passphrase; a limit, so a huge "password" cannot keep the server busy */
export const MAX_PASSWORD_LENGTH = 128

/** How much work one hash takes. OWASP's choice for scrypt: N=2^15, r=8, p=3 (32 MB, about 0.1-0.2 s). */
export interface ScryptCost {
  N: number
  r: number
  p: number
}
export const SCRYPT_COST: ScryptCost = { N: 2 ** 15, r: 8, p: 3 }

const KEY_LENGTH = 64
const SALT_LENGTH = 16

function derive(password: string, salt: Buffer, { N, r, p }: ScryptCost): Promise<Buffer> {
  // scrypt needs 128 * N * r bytes; Node's default limit is just below that for N=2^15.
  const options: ScryptOptions = { N, r, p, maxmem: 256 * N * r }
  return new Promise((resolve, reject) =>
    scrypt(password, salt, KEY_LENGTH, options, (error, key) => (error ? reject(error) : resolve(key))),
  )
}

/**
 * The same password, however it was typed: a letter with an accent can be one
 * character or two, and NFKC makes them the same (NIST SP 800-63B).
 */
function normalize(password: string): string {
  return password.normalize('NFKC')
}

/** The hash to keep: scrypt$N$r$p$salt$hash. The cost is part of it, so it can grow later. */
export async function hashPassword(password: string, cost: ScryptCost = SCRYPT_COST): Promise<string> {
  const salt = randomBytes(SALT_LENGTH)
  const key = await derive(normalize(password), salt, cost)
  return ['scrypt', cost.N, cost.r, cost.p, salt.toString('base64'), key.toString('base64')].join('$')
}

/** Whether the password is the one this hash was made from */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, N, r, p, salt, hash] = stored.split('$')
  if (scheme !== 'scrypt' || !hash) return false
  const expected = Buffer.from(hash, 'base64')
  const key = await derive(normalize(password), Buffer.from(salt, 'base64'), {
    N: Number(N),
    r: Number(r),
    p: Number(p),
  })
  // Compares every byte, however early they differ, so how long the check
  // takes says nothing about the password.
  return key.length === expected.length && timingSafeEqual(key, expected)
}

/**
 * A hash to check against when there is no such person, so that signing in
 * with an email that is not registered takes as long as with one that is,
 * and the time does not tell which emails have accounts.
 */
let decoy: Promise<string> | null = null
export async function verifyAgainstNothing(password: string, cost: ScryptCost = SCRYPT_COST): Promise<void> {
  decoy ??= hashPassword('decoy password that matches nothing', cost)
  await verifyPassword(password, await decoy)
}

/**
 * Why a new password is not good enough, or null. NIST's rules: length, and
 * not a password everyone uses. No rules of "a capital and a digit", which
 * only make people write passwords down.
 */
export function passwordProblem(password: string, email?: string | null): PasswordProblem | null {
  const normalized = normalize(password)
  // Characters, not UTF-16 units: an emoji or a Hebrew letter counts as one.
  const length = [...normalized].length
  if (length < MIN_PASSWORD_LENGTH) return 'tooShort'
  if (length > MAX_PASSWORD_LENGTH) return 'tooLong'
  const lower = normalized.toLowerCase()
  if (COMMON_PASSWORDS.has(lower) || new Set(lower).size === 1) return 'common'
  if (email) {
    const lowerEmail = email.trim().toLowerCase()
    if (lower === lowerEmail || lower === lowerEmail.split('@')[0]) return 'likeEmail'
  }
  return null
}
