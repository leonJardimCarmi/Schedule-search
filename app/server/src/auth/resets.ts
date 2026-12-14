// Links to choose a new password (step 6.8): made, found and used.
import { createHash, randomBytes } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'

export const RESET_MINUTES = 60
const hash = (token: string) => createHash('sha256').update(token).digest('hex')

export interface ResetPerson {
  personId: number
  email: string
  displayName: string
}

/** Whoever can sign in with this email (an owner or a manager), or null */
export function personWithEmail(db: DatabaseSync, email: string): ResetPerson | null {
  const row = db
    .prepare('SELECT id, email, display_name FROM people WHERE email = ? AND password_hash IS NOT NULL')
    .get(email)
  return row ? { personId: Number(row.id), email: String(row.email), displayName: String(row.display_name) } : null
}

/** A new link for the person; an earlier one stops working */
export function createReset(db: DatabaseSync, personId: number, now: Date): string {
  const token = randomBytes(32).toString('base64url')
  const expires = new Date(now.getTime() + RESET_MINUTES * 60 * 1000).toISOString()
  db.prepare(
    `INSERT INTO password_resets (token_hash, person_id, created_at, expires_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (person_id) DO UPDATE
       SET token_hash = excluded.token_hash, created_at = excluded.created_at, expires_at = excluded.expires_at`,
  ).run(hash(token), personId, now.toISOString(), expires)
  return token
}

/** The person a link is for, if it is not used and not ended */
export function findReset(db: DatabaseSync, token: string, now: Date): ResetPerson | null {
  const row = db
    .prepare(
      `SELECT p.id, p.email, p.display_name FROM password_resets r JOIN people p ON p.id = r.person_id
       WHERE r.token_hash = ? AND r.expires_at > ?`,
    )
    .get(hash(token), now.toISOString())
  return row ? { personId: Number(row.id), email: String(row.email), displayName: String(row.display_name) } : null
}

/**
 * The new password: the link is used up, and every sign-in of the person ends,
 * on every device and in every business, since whoever knew the old password
 * may have been signed in with it.
 */
export function useReset(db: DatabaseSync, personId: number, passwordHash: string): void {
  db.exec('BEGIN')
  try {
    db.prepare('UPDATE people SET password_hash = ? WHERE id = ?').run(passwordHash, personId)
    db.prepare('DELETE FROM password_resets WHERE person_id = ?').run(personId)
    db.prepare('DELETE FROM sessions WHERE person_id = ?').run(personId)
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}
