// What an employee answers from the phone (A25, step 7.2c: a table for each
// week, the user's drawing), as pure functions. An answer is per shift of the
// round, "available" or "preferred"; a shift left empty is one they cannot
// work. A day may add hours and "a double is fine". In the problem each of
// them becomes a line (shared answersToLines).
import type { DayAnswer, RoundShift, ShiftAnswer } from '@schedule-search/shared'
import { datesOf, weekday } from '../problem/template.ts'

export type AnswerType = ShiftAnswer['type']

/** One tap: empty, then available, then preferred, then empty again */
export function nextAnswer(type: AnswerType | undefined): AnswerType | null {
  if (type === undefined) return 'available'
  if (type === 'available') return 'preferred'
  return null
}

/** The weeks of the period, Sunday to Saturday, each with its dates inside the period */
export function weeksOf(period: { start: string; end: string }): string[][] {
  const weeks: string[][] = []
  for (const date of datesOf(period)) {
    if (weeks.length === 0 || weekday(date) === 0) weeks.push([])
    weeks[weeks.length - 1].push(date)
  }
  return weeks
}

/** A row of a week's table: the shifts of one name (or of the same hours, when they have no name) */
export interface ShiftRow {
  name: string
  /** The row's hours when all its shifts have the same ones, to show once */
  time: string | null
  byDate: Map<string, RoundShift>
}

/** How a shift is called: its name in the weekly template, or its hours */
export function shiftName(shift: RoundShift): string {
  return shift.name ?? shift.time
}

/** The rows of the week, in the order they first come in it (the template's order in a day) */
export function rowsOf(shifts: RoundShift[], dates: string[]): ShiftRow[] {
  const inWeek = new Set(dates)
  const rows = new Map<string, ShiftRow>()
  const ordered = shifts.filter((s) => inWeek.has(s.date)).sort((a, b) => a.date.localeCompare(b.date))
  for (const shift of ordered) {
    const name = shiftName(shift)
    const row = rows.get(name) ?? { name, time: shift.time, byDate: new Map() }
    // Two shifts of one name on one day (rare): the second gets a row of its own
    const key = row.byDate.has(shift.date) ? `${name} (${shift.time})` : name
    const target = key === name ? row : (rows.get(key) ?? { name: key, time: shift.time, byDate: new Map() })
    target.byDate.set(shift.date, shift)
    if (target.time !== shift.time) target.time = null
    rows.set(key, target)
  }
  return [...rows.values()]
}

export function answerOf(answers: ShiftAnswer[], shift: string): AnswerType | undefined {
  return answers.find((answer) => answer.shift === shift)?.type
}

/** The answer for one shift, or none (null) */
export function withAnswer(answers: ShiftAnswer[], shift: string, type: AnswerType | null): ShiftAnswer[] {
  const others = answers.filter((answer) => answer.shift !== shift)
  return type ? [...others, { shift, type }] : others
}

/** The answers in the order of the round's shifts, as they are sent */
export function inRoundOrder(answers: ShiftAnswer[], shifts: RoundShift[]): ShiftAnswer[] {
  const order = new Map(shifts.map((shift, i) => [shift.id, i]))
  return [...answers].sort((a, b) => (order.get(a.shift) ?? 0) - (order.get(b.shift) ?? 0))
}

/** The shifts with no answer */
export function unanswered(answers: ShiftAnswer[], shifts: RoundShift[]): RoundShift[] {
  const answered = new Set(answers.map((answer) => answer.shift))
  return shifts.filter((shift) => !answered.has(shift.id))
}

/** Every shift with no answer gets this one; the answered ones stay as they are */
export function fillUnanswered(answers: ShiftAnswer[], shifts: RoundShift[], type: AnswerType): ShiftAnswer[] {
  return [...answers, ...unanswered(answers, shifts).map((shift) => ({ shift: shift.id, type }))]
}

export function dayOf(days: DayAnswer[], date: string): DayAnswer {
  return days.find((day) => day.date === date) ?? { date }
}

/** One day changed; a day with nothing to say is dropped, and the days stay in date order */
export function withDay(days: DayAnswer[], date: string, changes: Omit<DayAnswer, 'date'>): DayAnswer[] {
  const { double, hours = [] } = { ...dayOf(days, date), ...changes }
  const others = days.filter((day) => day.date !== date)
  if (!double && hours.length === 0) return others
  const day: DayAnswer = { date, ...(double && { double }), ...(hours.length > 0 && { hours }) }
  return [...others, day].sort((a, b) => a.date.localeCompare(b.date))
}

const HOURS = /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/

/** The first day whose hours cannot be sent: one with a start or an end missing, or the same twice */
export function dayWithBadHours(days: DayAnswer[]): { date: string; why: 'incomplete' | 'twice' } | null {
  for (const { date, hours = [] } of days) {
    if (hours.some((range) => !HOURS.test(range))) return { date, why: 'incomplete' }
    if (new Set(hours).size !== hours.length) return { date, why: 'twice' }
  }
  return null
}

export const answerMarks: Record<AnswerType, string> = { available: '✓', preferred: '★' }
export const answerNames: Record<AnswerType, string> = { available: 'זמין', preferred: 'מעדיף' }

export function shiftsText(count: number): string {
  return count === 1 ? 'משמרת אחת' : `${count} משמרות`
}
