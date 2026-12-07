// The hand-made schedule (stage 5, A21): who works in which shift, as the
// manager changes it. Pure functions, as in problem/: each gets the schedule
// and returns a new one. The engine checks it (POST /api/check); nothing
// here knows the rules.
import type { Schedule } from '@schedule-search/shared'
import type { Draft } from '../problem/draft.ts'

export interface HandMade {
  /** Shift id -> the ids of the employees in it */
  assignments: Record<string, number[]>
  /** Where it started: a schedule of a result (its name in the header, and its rank), or null */
  from: { name: string; rank: number } | null
  /** The file it was opened from, if any */
  fileName: string | null
}

/** A schedule of the engine, as a hand-made one to change */
export function fromSchedule(schedule: Schedule, name: string): HandMade {
  return {
    assignments: Object.fromEntries(schedule.shifts.map((s) => [s.shift, s.staff.map((p) => p.employee)])),
    from: { name, rank: schedule.rank },
    fileName: null,
  }
}

/** Every shift of the problem, with nobody in it */
export function emptyFor(draft: Draft): HandMade {
  return { assignments: Object.fromEntries(draft.shifts.map((s) => [s.id, []])), from: null, fileName: null }
}

export function assign(handMade: HandMade, shift: string, employee: number): HandMade {
  const staff = handMade.assignments[shift] ?? []
  if (staff.includes(employee)) return handMade // once in a shift (the schema says so too)
  return { ...handMade, assignments: { ...handMade.assignments, [shift]: [...staff, employee] } }
}

export function unassign(handMade: HandMade, shift: string, employee: number): HandMade {
  const staff = handMade.assignments[shift] ?? []
  return { ...handMade, assignments: { ...handMade.assignments, [shift]: staff.filter((e) => e !== employee) } }
}

/** Moves an employee from one shift to another: one change, not two */
export function move(handMade: HandMade, from: string, to: string, employee: number): HandMade {
  if (from === to) return handMade
  return assign(unassign(handMade, from, employee), to, employee)
}

export function assignmentCount(handMade: HandMade): number {
  return Object.values(handMade.assignments).reduce((n, staff) => n + staff.length, 0)
}

/** What in the hand-made schedule the problem does not have: a schedule of another problem */
export interface Mismatch {
  /** Shifts in the schedule that the problem does not have */
  unknownShifts: string[]
  /** Employees in the schedule that the problem does not have */
  unknownEmployees: number[]
}

export function mismatch(draft: Draft, handMade: HandMade): Mismatch {
  const shifts = new Set(draft.shifts.map((s) => s.id))
  const employees = new Set(draft.employees.map((e) => e.id))
  const used = new Set(Object.values(handMade.assignments).flat())
  return {
    unknownShifts: Object.keys(handMade.assignments).filter((id) => !shifts.has(id)),
    unknownEmployees: [...used].filter((id) => !employees.has(id)).sort((a, b) => a - b),
  }
}

/**
 * The schedule as the engine reads it (schedule.schema.json, D51): every
 * shift of the problem, in its order, empty ones too, so the engine does not
 * warn about a shift left out; and nothing the problem does not have.
 */
export function toScheduleFile(draft: Draft, handMade: HandMade): { assignments: Record<string, number[]> } {
  const employees = new Set(draft.employees.map((e) => e.id))
  return {
    assignments: Object.fromEntries(
      draft.shifts.map((s) => [s.id, (handMade.assignments[s.id] ?? []).filter((e) => employees.has(e))]),
    ),
  }
}
