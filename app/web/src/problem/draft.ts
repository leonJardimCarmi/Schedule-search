// The problem the manager builds (stage 4, A18): the problem file itself
// (contract/problem.schema.json), so what is built is exactly what the
// engine reads, and any problem file can be opened and edited without a
// conversion. Until stage 6 it is kept in the browser (draftStorage.ts).
import type { ProblemInput } from '@schedule-search/shared'

export type Draft = ProblemInput

/** A new problem: next month, with no employees and no shifts yet */
export function newDraft(today: Date): Draft {
  const year = today.getFullYear()
  const month = today.getMonth() + 1 // next month, 0-based; Date rolls over a year by itself
  return {
    period: { start: isoDate(new Date(year, month, 1)), end: isoDate(new Date(year, month + 1, 0)) },
    employees: [],
    shifts: [],
  }
}

/** "2026-12-01", in local time (toISOString would move the date by the time zone) */
export function isoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/** The days of a period, inclusive: 0 when the end is before the start */
export function periodDays({ start, end }: Draft['period']): number {
  const days = (Date.parse(end) - Date.parse(start)) / 86_400_000 + 1
  return Number.isFinite(days) && days > 0 ? Math.round(days) : 0
}

/**
 * Whether saved data has the shape the pages need to show it. Not the
 * schema: a draft in the middle of editing may not pass it yet (an
 * employee with no name), and is still the manager's work, so it is kept.
 */
export function isDraftShaped(value: unknown): value is Draft {
  if (typeof value !== 'object' || value === null) return false
  const { period, employees, shifts } = value as Partial<Draft>
  return (
    typeof period?.start === 'string' &&
    typeof period.end === 'string' &&
    Array.isArray(employees) &&
    Array.isArray(shifts)
  )
}
