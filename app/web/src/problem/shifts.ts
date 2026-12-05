// Changes to the shifts of the problem being built (4.3, A18), as pure
// functions, like employees.ts.
import type { Draft } from './draft.ts'
import { shiftId, type Shift } from './template.ts'

export type ShiftChanges = Partial<Pick<Shift, 'time' | 'min' | 'wanted' | 'role'>>

export function updateShift(draft: Draft, id: string, changes: ShiftChanges): Draft {
  return {
    ...draft,
    shifts: draft.shifts.map((shift) => {
      if (shift.id !== id) return shift
      const updated: Shift = { ...shift, ...changes }
      if (!updated.role) delete updated.role // no role: open to everyone, and left out of the file
      return updated
    }),
  }
}

export function removeShift(draft: Draft, id: string): Draft {
  return { ...draft, shifts: draft.shifts.filter((s) => s.id !== id) }
}

/**
 * Adds a shift on a date, after that date's shifts. Its code is the first
 * free "X1", "X2"... of that date, so the id stays unique.
 */
export function addShift(draft: Draft, date: string): Draft {
  const ids = new Set(draft.shifts.map((s) => s.id))
  let n = 1
  while (ids.has(shiftId(date, `X${n}`))) n++
  const shift: Shift = { id: shiftId(date, `X${n}`), date, time: '08:00-16:00', min: 1, wanted: 1 }
  const after = draft.shifts.findLastIndex((s) => s.date <= date)
  const shifts = [...draft.shifts]
  shifts.splice(after + 1, 0, shift)
  return { ...draft, shifts }
}

/** The shifts whose date is not in the period (after the period changed): the engine refuses them */
export function shiftsOutsidePeriod(draft: Draft): Shift[] {
  const { start, end } = draft.period
  return draft.shifts.filter((s) => s.date < start || s.date > end)
}

export function removeShiftsOutsidePeriod(draft: Draft): Draft {
  const outside = new Set(shiftsOutsidePeriod(draft))
  return { ...draft, shifts: draft.shifts.filter((s) => !outside.has(s)) }
}

/** The shifts grouped by date, in the order of the problem */
export function shiftsByDate(shifts: Shift[]): [string, Shift[]][] {
  const byDate = new Map<string, Shift[]>()
  for (const shift of shifts) byDate.set(shift.date, [...(byDate.get(shift.date) ?? []), shift])
  return [...byDate]
}
