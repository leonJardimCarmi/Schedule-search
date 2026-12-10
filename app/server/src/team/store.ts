// The people of a business, and invitations to join it (A22, step 6.5).
// Every query names the business, which comes from the session.
import { createHash, randomBytes } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { PendingInvite, Role, TeamMember } from '@schedule-search/shared'

export const INVITE_DAYS = 7
const DAY = 24 * 60 * 60 * 1000
const hash = (token: string) => createHash('sha256').update(token).digest('hex')

export function listMembers(db: DatabaseSync, businessId: number): TeamMember[] {
  return db
    .prepare(
      `SELECT p.id, p.display_name, p.email, p.password_hash, m.role, m.username, m.employee_id
       FROM memberships m JOIN people p ON p.id = m.person_id
       WHERE m.business_id = ?
       ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'manager' THEN 1 ELSE 2 END, m.employee_id, p.display_name`,
    )
    .all(businessId)
    .map((row) => ({
      personId: Number(row.id),
      displayName: String(row.display_name),
      email: row.email as string | null,
      role: row.role as Role,
      username: row.username as string | null,
      employeeId: row.employee_id === null ? null : Number(row.employee_id),
      status: row.password_hash === null ? ('pending' as const) : ('active' as const),
    }))
}

/** Invitations not used yet and not ended */
export function listInvites(db: DatabaseSync, businessId: number, now: Date): PendingInvite[] {
  return db
    .prepare(
      `SELECT id, email, role, created_at, expires_at FROM invites
       WHERE business_id = ? AND expires_at > ? ORDER BY created_at`,
    )
    .all(businessId, now.toISOString())
    .map((row) => ({
      id: Number(row.id),
      email: String(row.email),
      role: 'manager' as const,
      createdAt: String(row.created_at),
      expiresAt: String(row.expires_at),
    }))
}

export type Invited = { ok: true; token: string; invite: PendingInvite } | { ok: false; reason: 'alreadyMember' }

/**
 * A new invitation, and its token (for the link; it is not kept). Inviting
 * the same email again replaces the earlier invitation, so only the newest
 * link works.
 */
export function createInvite(
  db: DatabaseSync,
  { businessId, email, invitedBy, now }: { businessId: number; email: string; invitedBy: number; now: Date },
): Invited {
  const member = db
    .prepare('SELECT 1 FROM memberships m JOIN people p ON p.id = m.person_id WHERE m.business_id = ? AND p.email = ?')
    .get(businessId, email)
  if (member) return { ok: false, reason: 'alreadyMember' }

  const token = randomBytes(32).toString('base64url')
  const createdAt = now.toISOString()
  const expiresAt = new Date(now.getTime() + INVITE_DAYS * DAY).toISOString()
  db.exec('BEGIN')
  try {
    db.prepare('DELETE FROM invites WHERE business_id = ? AND email = ?').run(businessId, email)
    db.prepare('DELETE FROM invites WHERE expires_at <= ?').run(createdAt)
    const id = Number(
      db
        .prepare(
          `INSERT INTO invites (token_hash, business_id, email, role, invited_by, created_at, expires_at)
           VALUES (?, ?, ?, 'manager', ?, ?, ?)`,
        )
        .run(hash(token), businessId, email, invitedBy, createdAt, expiresAt).lastInsertRowid,
    )
    db.exec('COMMIT')
    return { ok: true, token, invite: { id, email, role: 'manager', createdAt, expiresAt } }
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

export interface FoundInvite {
  id: number
  businessId: number
  businessName: string
  email: string
  role: 'manager'
  /** The person who has this email, if there is one: then they join with their own password */
  person: { id: number; passwordHash: string | null } | null
}

/** The invitation a token belongs to, if it is not used and not ended */
export function findInvite(db: DatabaseSync, token: string, now: Date): FoundInvite | null {
  const row = db
    .prepare(
      `SELECT i.id, i.business_id, b.name, i.email FROM invites i JOIN businesses b ON b.id = i.business_id
       WHERE i.token_hash = ? AND i.expires_at > ?`,
    )
    .get(hash(token), now.toISOString())
  if (!row) return null
  const person = db.prepare('SELECT id, password_hash FROM people WHERE email = ?').get(String(row.email))
  return {
    id: Number(row.id),
    businessId: Number(row.business_id),
    businessName: String(row.name),
    email: String(row.email),
    role: 'manager',
    person: person ? { id: Number(person.id), passwordHash: person.password_hash as string | null } : null,
  }
}

/**
 * Uses the invitation: the person (new, or the one with the email) becomes a
 * member, and the invitation is gone. Returns the person's id. All of it, or none.
 */
export function acceptInvite(
  db: DatabaseSync,
  invite: FoundInvite,
  newPerson: { displayName: string; passwordHash: string } | null,
  now: Date,
): number {
  const at = now.toISOString()
  db.exec('BEGIN')
  try {
    const personId =
      invite.person?.id ??
      Number(
        db
          .prepare('INSERT INTO people (email, display_name, password_hash, created_at) VALUES (?, ?, ?, ?)')
          .run(invite.email, newPerson!.displayName, newPerson!.passwordHash, at).lastInsertRowid,
      )
    // Already a member (invited twice, say): the role they have stays
    db.prepare(
      `INSERT INTO memberships (business_id, person_id, role, created_at) VALUES (?, ?, ?, ?)
       ON CONFLICT DO NOTHING`,
    ).run(invite.businessId, personId, invite.role, at)
    db.prepare('DELETE FROM invites WHERE id = ?').run(invite.id)
    db.exec('COMMIT')
    return personId
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

export function cancelInvite(db: DatabaseSync, businessId: number, inviteId: number): boolean {
  return (
    Number(db.prepare('DELETE FROM invites WHERE id = ? AND business_id = ?').run(inviteId, businessId).changes) === 1
  )
}

export type Removed = { ok: true } | { ok: false; reason: 'notMember' | 'owner' | 'notAllowed' }

/**
 * Takes a person out of the business: the membership, and their sessions for
 * it, at once. A manager may take out employees; only the owner, managers
 * (A22). A person left in no business is deleted, with their account.
 */
export function removeMember(db: DatabaseSync, businessId: number, personId: number, byRole: Role): Removed {
  const row = db
    .prepare('SELECT role FROM memberships WHERE business_id = ? AND person_id = ?')
    .get(businessId, personId)
  if (!row) return { ok: false, reason: 'notMember' }
  if (row.role === 'owner') return { ok: false, reason: 'owner' }
  if (row.role === 'manager' && byRole !== 'owner') return { ok: false, reason: 'notAllowed' }
  db.exec('BEGIN')
  try {
    db.prepare('DELETE FROM memberships WHERE business_id = ? AND person_id = ?').run(businessId, personId)
    db.prepare('DELETE FROM sessions WHERE business_id = ? AND person_id = ?').run(businessId, personId)
    db.prepare('DELETE FROM people WHERE id = ? AND NOT EXISTS (SELECT 1 FROM memberships WHERE person_id = ?)').run(
      personId,
      personId,
    )
    db.exec('COMMIT')
    return { ok: true }
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}
