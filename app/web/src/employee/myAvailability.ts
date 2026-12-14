// The availability an employee sends from the phone (A25, step 7.2), as pure
// functions. The lines are the problem file's own (D5), the same as the
// availability tab (4.4): a date with no line is a day the employee cannot
// work, because the engine's availability is opt-in.
import type { AvailabilityLine } from '@schedule-search/shared'
import { typeNames } from '../pages/builder/availabilityText.ts'

type AvailabilityType = AvailabilityLine['type']

export function linesOn(lines: AvailabilityLine[], date: string): AvailabilityLine[] {
  return lines.filter((line) => line.date === date)
}

/** These lines on this date, instead of the ones it had; the lines stay in date order */
export function withDay(lines: AvailabilityLine[], date: string, day: AvailabilityLine[]): AvailabilityLine[] {
  const others = lines.filter((line) => line.date !== date)
  return [...others, ...day.map((line) => ({ ...line, date }))].sort((a, b) => a.date.localeCompare(b.date))
}

/** A whole day of one type, or nothing (null) */
export function wholeDay(lines: AvailabilityLine[], date: string, type: AvailabilityType | null): AvailabilityLine[] {
  return withDay(lines, date, type ? [{ date, type }] : [])
}

/** The dates with no line */
export function unmarkedDates(lines: AvailabilityLine[], dates: string[]): string[] {
  const marked = new Set(lines.map((line) => line.date))
  return dates.filter((date) => !marked.has(date))
}

/** Every date with no line gets a whole day of this type; marked dates stay as they are */
export function fillUnmarked(lines: AvailabilityLine[], dates: string[], type: AvailabilityType): AvailabilityLine[] {
  return unmarkedDates(lines, dates).reduce((all, date) => wholeDay(all, date, type), lines)
}

/** What a day says, in words: "זמין 08:00-14:00, מאשר כפולה · לא זמין 16:00-20:00" */
export function dayText(day: AvailabilityLine[]): string {
  if (day.length === 0) return 'לא סומן: לא תשובץ ביום הזה'
  return day
    .map((line) => `${typeNames[line.type]} ${line.time ?? 'כל היום'}${line.double ? ', מאשר כפולה' : ''}`)
    .join(' · ')
}

export function daysText(count: number): string {
  return count === 1 ? 'יום אחד' : `${count} ימים`
}
