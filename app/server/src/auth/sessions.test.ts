import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDatabase } from '../db/database.ts'
import { registerBusiness } from './accounts.ts'
import { createSession, deleteSession, findSession, SESSION_DAYS } from './sessions.ts'

const DAY = 24 * 60 * 60 * 1000
const start = new Date('2026-12-08T10:00:00.000Z')
const later = (days: number) => new Date(start.getTime() + days * DAY)

let db: DatabaseSync
let personId: number
let businessId: number
beforeEach(() => {
  db = openDatabase(':memory:')
  const input = {
    businessName: 'Cafe',
    businessCode: 'cafe-tlv',
    displayName: 'Dana',
    email: 'dana@example.com',
    passwordHash: 'x',
  }
  const registered = registerBusiness(db, input, start)
  if (!registered.ok) throw new Error('not registered')
  ;({ personId, businessId } = registered)
})
afterEach(() => db.close())

const expiresAt = () => String(db.prepare('SELECT expires_at FROM sessions').get()?.expires_at)

describe('sessions', () => {
  it('finds who a token belongs to', () => {
    const token = createSession(db, personId, businessId, start)
    expect(findSession(db, token, start)).toEqual({
      person: { id: personId, displayName: 'Dana', email: 'dana@example.com' },
      business: { id: businessId, name: 'Cafe', code: 'cafe-tlv' },
      role: 'owner',
      extended: false,
    })
  })

  it('keeps only the hash of the token', () => {
    const token = createSession(db, personId, businessId, start)
    const row = db.prepare('SELECT token_hash FROM sessions').get()
    expect(row?.token_hash).not.toBe(token)
    expect(row?.token_hash).toMatch(/^[0-9a-f]{64}$/)
  })

  it('a token that is not a session is no one', () => {
    createSession(db, personId, businessId, start)
    expect(findSession(db, 'made-up-token', start)).toBeNull()
  })

  it('ends 30 days after it was last used', () => {
    const used = createSession(db, personId, businessId, start)
    const unused = createSession(db, personId, businessId, start)
    expect(findSession(db, used, later(SESSION_DAYS - 0.01))).not.toBeNull()
    expect(findSession(db, unused, later(SESSION_DAYS + 0.01))).toBeNull()
  })

  it('moves on when it is used, so a person who uses the app stays in', () => {
    const token = createSession(db, personId, businessId, start)
    expect(findSession(db, token, later(20))?.extended).toBe(true)
    expect(expiresAt()).toBe(later(20 + SESSION_DAYS).toISOString())
    expect(findSession(db, token, later(45))).not.toBeNull()
  })

  it('is written at most once a day, not on every request', () => {
    const token = createSession(db, personId, businessId, start)
    expect(findSession(db, token, later(0.5))?.extended).toBe(false)
    expect(expiresAt()).toBe(later(SESSION_DAYS).toISOString())
  })

  it('ends when the person no longer belongs to the business', () => {
    const token = createSession(db, personId, businessId, start)
    db.prepare('DELETE FROM memberships').run()
    expect(findSession(db, token, start)).toBeNull()
  })

  it('ends when it is deleted (signing out)', () => {
    const token = createSession(db, personId, businessId, start)
    deleteSession(db, token)
    expect(findSession(db, token, start)).toBeNull()
  })

  it('clears ended sessions when a new one starts', () => {
    createSession(db, personId, businessId, start)
    createSession(db, personId, businessId, later(SESSION_DAYS + 1))
    expect(db.prepare('SELECT count(*) AS n FROM sessions').get()?.n).toBe(1)
  })
})
