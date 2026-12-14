// What an employee answers from the phone (A25, step 7.2b: by shift, the
// user's choice), as pure functions. An answer is per shift of the round; a
// shift with no answer is one they will not be put in. In the problem every
// answer becomes a line with the shift's own hours (shared answersToLines).
import type { DayAnswer, RoundShift, ShiftAnswer } from '@schedule-search/shared'
import { typeNames } from '../pages/builder/availabilityText.ts'

export type AnswerType = ShiftAnswer['type']

/** The shifts of each date that has any, in the round's order */
export function shiftsByDate(shifts: RoundShift[]): [string, RoundShift[]][] {
  const byDate = new Map<string, RoundShift[]>()
  for (const shift of shifts) byDate.set(shift.date, [...(byDate.get(shift.date) ?? []), shift])
  return [...byDate].sort(([a], [b]) => a.localeCompare(b))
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
  const { note, double } = { ...dayOf(days, date), ...changes }
  const others = days.filter((day) => day.date !== date)
  if (!note && !double) return others
  const day: DayAnswer = { date, ...(note && { note }), ...(double && { double }) }
  return [...others, day].sort((a, b) => a.date.localeCompare(b.date))
}

/** How the shift is called: its name in the weekly template, or its hours */
export function shiftName(shift: RoundShift): string {
  return shift.name ?? shift.time
}

export function answerText(type: AnswerType | undefined): string {
  return type ? typeNames[type] : 'לא סומן: לא תשובץ בה'
}

export function shiftsText(count: number): string {
  return count === 1 ? 'משמרת אחת' : `${count} משמרות`
}
