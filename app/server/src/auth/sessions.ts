// Sign-ins (A22). The browser keeps a random token in a cookie, and the
// database keeps only its SHA-256 hash: a copy of the database cannot sign
// anyone in. A session lasts 30 days from the last time it was used (the
// user's choice): whoever uses the app at least once a month stays in.
import { createHash, randomBytes } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { Me, Role } from '@schedule-search/shared'

export const SESSION_DAYS = 30
const DAY = 24 * 60 * 60 * 1000
const SESSION_MS = SESSION_DAYS * DAY
/** A session is moved on at most once a day, not written on every request */
const EXTEND_AFTER_MS = DAY

const hash = (token: string) => createHash('sha256').update(token).digest('hex')

/** A new session; the token goes to the cookie, and is not kept */
export function createSession(db: DatabaseSync, personId: number, businessId: number, now: Date): string {
  const token = randomBytes(32).toString('base64url')
  // Ended sessions are not needed: cleared now and then, when a new one starts
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now.toISOString())
  db.prepare(
    'INSERT INTO sessions (token_hash, person_id, business_id, created_at, expires_at) VALUES (?, ?, ?, ?, ?)',
  ).run(hash(token), personId, businessId, now.toISOString(), new Date(now.getTime() + SESSION_MS).toISOString())
  return token
}

export interface SignedIn extends Me {
  /** Whether the session was moved on just now, so the cookie should be sent again */
  extended: boolean
}

/**
 * Who a token belongs to, or null: no such session, it has ended, or the
 * person no longer belongs to the business. Moves an old session on.
 */
export function findSession(db: DatabaseSync, token: string, now: Date): SignedIn | null {
  const row = db
    .prepare(
      `SELECT s.expires_at, p.id AS person_id, p.display_name, p.email,
              b.id AS business_id, b.name AS business_name, b.code, m.role
       FROM sessions s
       JOIN people p ON p.id = s.person_id
       JOIN businesses b ON b.id = s.business_id
       JOIN memberships m ON m.person_id = s.person_id AND m.business_id = s.business_id
       WHERE s.token_hash = ?`,
    )
    .get(hash(token))
  if (!row || String(row.expires_at) <= now.toISOString()) return null

  const expires = new Date(String(row.expires_at)).getTime()
  const extended = expires - now.getTime() < SESSION_MS - EXTEND_AFTER_MS
  if (extended) {
    db.prepare('UPDATE sessions SET expires_at = ? WHERE token_hash = ?').run(
      new Date(now.getTime() + SESSION_MS).toISOString(),
      hash(token),
    )
  }
  return {
    person: { id: Number(row.person_id), displayName: String(row.display_name), email: row.email as string | null },
    business: { id: Number(row.business_id), name: String(row.business_name), code: String(row.code) },
    role: row.role as Role,
    extended,
  }
}

export function deleteSession(db: DatabaseSync, token: string): void {
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hash(token))
}
