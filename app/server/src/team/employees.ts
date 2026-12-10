// Employees' accounts (A22, step 6.6): made by a manager with a username and
// an activation code, activated by the employee with a password and a name of
// their own. Every query names the business.
import { createHash, randomInt } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'

export const CODE_HOURS = 72
const HOUR = 60 * 60 * 1000
/** Letters of any language, digits, and . _ - ; no spaces. An employee's number fits. */
export const USERNAME = /^[\p{L}\p{N}._-]{1,32}$/u

const hash = (code: string) => createHash('sha256').update(code).digest('hex')

/** A number below a million as the code: always six digits, 42 is "000042" */
export function formatCode(n: number): string {
  return String(n).padStart(6, '0')
}

/** Six digits, from a random source fit for secrets */
function newCode(): string {
  return formatCode(randomInt(0, 1_000_000))
}

export interface Code {
  code: string
  expiresAt: string
}

function storeCode(db: DatabaseSync, businessId: number, personId: number, now: Date): Code {
  const code = newCode()
  const expiresAt = new Date(now.getTime() + CODE_HOURS * HOUR).toISOString()
  db.prepare(
    `INSERT INTO activation_codes (business_id, person_id, code_hash, created_at, expires_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (business_id, person_id) DO UPDATE
       SET code_hash = excluded.code_hash, created_at = excluded.created_at, expires_at = excluded.expires_at`,
  ).run(businessId, personId, hash(code), now.toISOString(), expiresAt)
  return { code, expiresAt }
}

export type Made = ({ ok: true; personId: number } & Code) | { ok: false; taken: 'username' | 'employee' }

/** A new employee account, waiting for its code: all of it, or none */
export function createEmployee(
  db: DatabaseSync,
  { businessId, username, employeeId, now }: { businessId: number; username: string; employeeId: number; now: Date },
): Made {
  const at = now.toISOString()
  db.exec('BEGIN')
  try {
    if (
      db
        .prepare('SELECT 1 FROM memberships WHERE business_id = ? AND username = ? COLLATE NOCASE')
        .get(businessId, username)
    ) {
      db.exec('ROLLBACK')
      return { ok: false, taken: 'username' }
    }
    if (db.prepare('SELECT 1 FROM memberships WHERE business_id = ? AND employee_id = ?').get(businessId, employeeId)) {
      db.exec('ROLLBACK')
      return { ok: false, taken: 'employee' }
    }
    // Until the employee chooses a name, the username stands for it
    const personId = Number(
      db.prepare('INSERT INTO people (display_name, created_at) VALUES (?, ?)').run(username, at).lastInsertRowid,
    )
    db.prepare(
      `INSERT INTO memberships (business_id, person_id, role, created_at, username, employee_id)
       VALUES (?, ?, 'employee', ?, ?, ?)`,
    ).run(businessId, personId, at, username, employeeId)
    const code = storeCode(db, businessId, personId, now)
    db.exec('COMMIT')
    return { ok: true, personId, ...code }
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

/**
 * A new code for an employee who forgot their password: the password is
 * cleared and their sign-ins end, so the code is the only way back in.
 */
export function resetEmployee(db: DatabaseSync, businessId: number, personId: number, now: Date): Code | null {
  const row = db
    .prepare("SELECT 1 FROM memberships WHERE business_id = ? AND person_id = ? AND role = 'employee'")
    .get(businessId, personId)
  if (!row) return null
  db.exec('BEGIN')
  try {
    db.prepare('UPDATE people SET password_hash = NULL WHERE id = ?').run(personId)
    db.prepare('DELETE FROM sessions WHERE person_id = ?').run(personId)
    const code = storeCode(db, businessId, personId, now)
    db.exec('COMMIT')
    return code
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

export interface EmployeeToSignIn {
  personId: number
  businessId: number
  passwordHash: string | null
  /** The code waiting, if there is one and it has not ended */
  code: { hash: string } | null
}

/** The employee with this username in the business with this code, or null */
export function findEmployee(
  db: DatabaseSync,
  businessCode: string,
  username: string,
  now: Date,
): EmployeeToSignIn | null {
  const row = db
    .prepare(
      `SELECT p.id, p.password_hash, b.id AS business_id, c.code_hash, c.expires_at
       FROM businesses b
       JOIN memberships m ON m.business_id = b.id AND m.role = 'employee' AND m.username = ? COLLATE NOCASE
       JOIN people p ON p.id = m.person_id
       LEFT JOIN activation_codes c ON c.business_id = b.id AND c.person_id = p.id
       WHERE b.code = ?`,
    )
    .get(username, businessCode)
  if (!row) return null
  const live = row.code_hash !== null && String(row.expires_at) > now.toISOString()
  return {
    personId: Number(row.id),
    businessId: Number(row.business_id),
    passwordHash: row.password_hash as string | null,
    code: live ? { hash: String(row.code_hash) } : null,
  }
}

/** Whether a typed code is the one waiting (the comparison of hashes is not of secrets the employee chose) */
export function codeMatches(employee: EmployeeToSignIn, typed: string): boolean {
  return employee.code !== null && hash(typed.replace(/\D/g, '')) === employee.code.hash
}

/** The employee's own password and name: the code is used up */
export function activateEmployee(
  db: DatabaseSync,
  employee: EmployeeToSignIn,
  { displayName, passwordHash }: { displayName: string; passwordHash: string },
): void {
  db.exec('BEGIN')
  try {
    db.prepare('UPDATE people SET display_name = ?, password_hash = ? WHERE id = ?').run(
      displayName,
      passwordHash,
      employee.personId,
    )
    db.prepare('DELETE FROM activation_codes WHERE business_id = ? AND person_id = ?').run(
      employee.businessId,
      employee.personId,
    )
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}
