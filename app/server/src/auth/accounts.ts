// Accounts in the database (A22): a new business with its owner, and finding
// a person to sign in. Every query uses ? parameters.
import type { DatabaseSync } from 'node:sqlite'

export interface NewBusiness {
  businessName: string
  businessCode: string
  displayName: string
  email: string
  passwordHash: string
}

export type Registered =
  { ok: true; personId: number; businessId: number } | { ok: false; taken: 'email' | 'businessCode' }

/** The business, its owner, and the owner's membership: all three, or none */
export function registerBusiness(db: DatabaseSync, input: NewBusiness, now: Date): Registered {
  const at = now.toISOString()
  db.exec('BEGIN')
  try {
    if (db.prepare('SELECT 1 FROM businesses WHERE code = ?').get(input.businessCode)) {
      db.exec('ROLLBACK')
      return { ok: false, taken: 'businessCode' }
    }
    if (db.prepare('SELECT 1 FROM people WHERE email = ?').get(input.email)) {
      db.exec('ROLLBACK')
      return { ok: false, taken: 'email' }
    }
    const businessId = Number(
      db
        .prepare('INSERT INTO businesses (name, code, created_at) VALUES (?, ?, ?)')
        .run(input.businessName, input.businessCode, at).lastInsertRowid,
    )
    const personId = Number(
      db
        .prepare('INSERT INTO people (email, display_name, password_hash, created_at) VALUES (?, ?, ?, ?)')
        .run(input.email, input.displayName, input.passwordHash, at).lastInsertRowid,
    )
    db.prepare('INSERT INTO memberships (business_id, person_id, role, created_at) VALUES (?, ?, ?, ?)').run(
      businessId,
      personId,
      'owner',
      at,
    )
    db.exec('COMMIT')
    return { ok: true, personId, businessId }
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

export interface PersonToSignIn {
  personId: number
  passwordHash: string
  /** The business to sign in to: the first one the person joined */
  businessId: number
}

/** The person with this email, with a password, and in a business; or null */
export function findByEmail(db: DatabaseSync, email: string): PersonToSignIn | null {
  const row = db
    .prepare(
      `SELECT p.id, p.password_hash, m.business_id FROM people p
       JOIN memberships m ON m.person_id = p.id
       WHERE p.email = ? AND p.password_hash IS NOT NULL
       ORDER BY m.created_at, m.business_id LIMIT 1`,
    )
    .get(email)
  if (!row) return null
  return { personId: Number(row.id), passwordHash: String(row.password_hash), businessId: Number(row.business_id) }
}
