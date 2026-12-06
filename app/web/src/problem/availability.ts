// The availability of the employees in the problem being built (4.4, A18),
// as pure functions. The lines are the problem file's own (D5): a date,
// optionally hours, and available, preferred or unavailable. A shift needs
// one available or preferred line that covers all of it, and unavailable
// wins. The engine decides; this only edits the lines.
//
// In stage 7 the employees will send these same lines from their phones.
import type { input } from '@schedule-search/shared'
import type { Draft } from './draft.ts'

export type AvailabilityLine = input.Availability
export type AvailabilityType = AvailabilityLine['type']

/** The lines of one employee on one date */
export function dayLines(employee: input.Employee, date: string): AvailabilityLine[] {
  return (employee.availability ?? []).filter((line) => line.date === date)
}

/** What a cell of the table shows: nothing, one whole-day type, or "hours" (anything else) */
export type CellState = 'none' | AvailabilityType | 'hours'

export function cellState(lines: AvailabilityLine[]): CellState {
  if (lines.length === 0) return 'none'
  if (lines.length === 1 && lines[0].time === undefined && !lines[0].double) return lines[0].type
  return 'hours'
}

/**
 * Sets the lines of one employee on one date, instead of the ones it had.
 * The lines stay in date order, and an employee with none has no
 * "availability" field, as a file written by hand.
 */
export function setDayLines(draft: Draft, employeeId: number, date: string, lines: AvailabilityLine[]): Draft {
  return {
    ...draft,
    employees: draft.employees.map((employee) => {
      if (employee.id !== employeeId) return employee
      const others = (employee.availability ?? []).filter((line) => line.date !== date)
      const availability = [...others, ...lines.map((line) => ({ ...line, date }))].sort((a, b) =>
        a.date.localeCompare(b.date),
      )
      return withAvailability(employee, availability)
    }),
  }
}

/** The employee with these lines, and with no "availability" field when there are none */
function withAvailability(employee: input.Employee, availability: AvailabilityLine[]): input.Employee {
  const { availability: _old, ...rest } = employee
  return availability.length > 0 ? { ...rest, availability } : rest
}

/** A whole day of one type, or nothing (null) */
export function setWholeDay(draft: Draft, employeeId: number, date: string, type: AvailabilityType | null): Draft {
  return setDayLines(draft, employeeId, date, type ? [{ date, type }] : [])
}

/** Every date of the period, for one employee, a whole day of one type (or nothing) */
export function setWholePeriod(draft: Draft, employeeId: number, dates: string[], type: AvailabilityType | null): Draft {
  return dates.reduce((d, date) => setWholeDay(d, employeeId, date, type), draft)
}

/** The lines whose date is not in the period: the engine ignores them, with a warning */
export function linesOutsidePeriod(draft: Draft): number {
  const { start, end } = draft.period
  return draft.employees.reduce(
    (count, e) => count + (e.availability ?? []).filter((l) => l.date < start || l.date > end).length,
    0,
  )
}

export function removeLinesOutsidePeriod(draft: Draft): Draft {
  const { start, end } = draft.period
  return {
    ...draft,
    employees: draft.employees.map((employee) => {
      if (!employee.availability) return employee
      return withAvailability(
        employee,
        employee.availability.filter((l) => l.date >= start && l.date <= end),
      )
    }),
  }
}

/** How many dates of the period an employee may work (has an available or preferred line) */
export function workableDays(employee: input.Employee, dates: string[]): number {
  const days = new Set(
    (employee.availability ?? []).filter((l) => l.type !== 'unavailable').map((l) => l.date),
  )
  return dates.filter((date) => days.has(date)).length
}
