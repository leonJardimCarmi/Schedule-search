// Rounds of sending availability, and what each employee sent (A25, step
// 7.1). Every query names the business, which comes from the session.
import type { DayAnswer, Round, RoundShift, ShiftAnswer, Submission } from '@schedule-search/shared'
import type { DatabaseSync } from 'node:sqlite'

/** Today, as a date of the calendar where the server runs (YYYY-MM-DD) */
export function today(now: Date): string {
  return now.toLocaleDateString('sv-SE')
}

interface RoundRow {
  id: number
  period_start: string
  period_end: string
  deadline: string
  closed_at: string | null
  shifts: string
}

function toRound(row: RoundRow, now: Date): Round {
  return {
    id: row.id,
    period: { start: row.period_start, end: row.period_end },
    deadline: row.deadline,
    open: row.closed_at === null && today(now) <= row.deadline,
    shifts: JSON.parse(row.shifts) as RoundShift[],
  }
}

/** The open round, or the last one; null when there has been none. An open
 * round is always the newest: no other opens while it is open. */
export function currentRound(db: DatabaseSync, businessId: number, now: Date): Round | null {
  const row = db
    .prepare(
      `SELECT id, period_start, period_end, deadline, closed_at, shifts FROM availability_rounds
       WHERE business_id = ? ORDER BY id DESC LIMIT 1`,
    )
    .get(businessId) as RoundRow | undefined
  return row ? toRound(row, now) : null
}

export type Opened = { ok: true; round: Round } | { ok: false }

/** A new round, unless one is open already */
export function openRound(
  db: DatabaseSync,
  businessId: number,
  { period, deadline, shifts }: { period: { start: string; end: string }; deadline: string; shifts: RoundShift[] },
  personId: number,
  now: Date,
): Opened {
  // One that was left open but whose last day has passed is closed now
  db.prepare(
    'UPDATE availability_rounds SET closed_at = ? WHERE business_id = ? AND closed_at IS NULL AND deadline < ?',
  ).run(now.toISOString(), businessId, today(now))
  if (db.prepare('SELECT 1 FROM availability_rounds WHERE business_id = ? AND closed_at IS NULL').get(businessId)) {
    return { ok: false }
  }
  db.prepare(
    `INSERT INTO availability_rounds (business_id, period_start, period_end, deadline, shifts, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(businessId, period.start, period.end, deadline, JSON.stringify(shifts), personId, now.toISOString())
  // The open round is the current one
  return { ok: true, round: currentRound(db, businessId, now)! }
}

/** Closes the open round: nobody may send to it any more */
export function closeRound(db: DatabaseSync, businessId: number, now: Date): boolean {
  const { changes } = db
    .prepare('UPDATE availability_rounds SET closed_at = ? WHERE business_id = ? AND closed_at IS NULL')
    .run(now.toISOString(), businessId)
  return Number(changes) > 0
}

function toSubmission(row: Record<string, unknown>): Submission {
  return {
    employeeId: Number(row.employee_id),
    answers: JSON.parse(String(row.answers)) as ShiftAnswer[],
    days: JSON.parse(String(row.days)) as DayAnswer[],
    note: (row.note as string | null) ?? null,
    submittedAt: String(row.submitted_at),
  }
}

export function submissions(db: DatabaseSync, roundId: number): Submission[] {
  return db
    .prepare(
      'SELECT employee_id, answers, days, note, submitted_at FROM availability_submissions WHERE round_id = ? ORDER BY employee_id',
    )
    .all(roundId)
    .map(toSubmission)
}

export function submissionOf(db: DatabaseSync, roundId: number, employeeId: number): Submission | null {
  const row = db
    .prepare(
      'SELECT employee_id, answers, days, note, submitted_at FROM availability_submissions WHERE round_id = ? AND employee_id = ?',
    )
    .get(roundId, employeeId)
  return row ? toSubmission(row) : null
}

/** What the employee sent: replaces what they sent before to the same round */
export function saveSubmission(
  db: DatabaseSync,
  roundId: number,
  { employeeId, personId, answers, days, note }: Omit<Submission, 'submittedAt'> & { personId: number },
  now: Date,
): Submission {
  const at = now.toISOString()
  db.prepare(
    `INSERT INTO availability_submissions (round_id, employee_id, person_id, answers, days, note, submitted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (round_id, employee_id) DO UPDATE
       SET person_id = excluded.person_id, answers = excluded.answers, days = excluded.days,
           note = excluded.note, submitted_at = excluded.submitted_at`,
  ).run(roundId, employeeId, personId, JSON.stringify(answers), JSON.stringify(days), note, at)
  return { employeeId, answers, days, note, submittedAt: at }
}
