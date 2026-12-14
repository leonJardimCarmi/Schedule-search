// The week template (4.3, A18): the manager's usual week, the shifts of each
// day of the week, from which the shifts of a whole period are made. It is
// the manager's default and lives apart from the problem: in the browser
// until stage 6, then in the manager's account.
import type { input } from '@schedule-search/shared'

export type Shift = input.Shift

/** One shift of the usual week */
export interface TemplateShift {
  /** Short and unique in its day ("M", "E", "N"): with the date it makes the shift's id, "1202-M" */
  code: string
  /** "07:00-15:00", as in the problem file; an end before the start goes past midnight,
   *  and the same start and end is 24 hours */
  time: string
  min: number
  wanted: number
  role?: string
  /** "פתיחה": what the employees see when they send their availability (7.2b). The
   *  problem file has no names, so it stays here: the engine knows the shift by its id. */
  name?: string
}

/** The shifts of each day of the week: 0 is Sunday (as Date.getUTCDay), 6 is Saturday */
export interface WeekTemplate {
  days: TemplateShift[][]
}

export const emptyTemplate = (): WeekTemplate => ({ days: [[], [], [], [], [], [], []] })

/** A common start: three shifts every day, one person each (the manager changes it) */
export function threeShiftsTemplate(): WeekTemplate {
  const day = (): TemplateShift[] => [
    { code: 'M', name: 'בוקר', time: '07:00-15:00', min: 1, wanted: 1 },
    { code: 'E', name: 'ערב', time: '15:00-23:00', min: 1, wanted: 1 },
    { code: 'N', name: 'לילה', time: '23:00-07:00', min: 1, wanted: 1 },
  ]
  return { days: Array.from({ length: 7 }, day) }
}

/** The day of the week of a date: 0 is Sunday. Read as UTC, so no time zone moves it. */
export function weekday(isoDate: string): number {
  const [year, month, day] = isoDate.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay()
}

/** Every date of the period, in order */
export function datesOf({ start, end }: { start: string; end: string }): string[] {
  const dates: string[] = []
  const [year, month, day] = start.split('-').map(Number)
  const last = Date.parse(end)
  for (let d = new Date(Date.UTC(year, month - 1, day)); d.getTime() <= last; d.setUTCDate(d.getUTCDate() + 1)) {
    dates.push(d.toISOString().slice(0, 10))
    if (dates.length > 3660) break // ten years: a guard against a mistyped year
  }
  return dates
}

/** The id of a shift: the date as MMDD and the code, as in the engine's examples ("1202-M") */
export function shiftId(date: string, code: string): string {
  return `${date.slice(5, 7)}${date.slice(8, 10)}-${code}`
}

/** The shifts of a period, made from the template: for each date, its day's shifts */
export function shiftsFromTemplate(period: { start: string; end: string }, template: WeekTemplate): Shift[] {
  return datesOf(period).flatMap((date) =>
    template.days[weekday(date)].map(({ code, time, min, wanted, role }) => ({
      id: shiftId(date, code),
      date,
      time,
      min,
      wanted,
      ...(role && { role }),
    })),
  )
}

const TIME = /^([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-5][0-9]$/

/** What is wrong with a shift of the template, by field, in the tab's words (A4) */
export interface TemplateShiftProblems {
  code?: string
  time?: string
  wanted?: string
}

export function templateShiftProblems(shift: TemplateShift, day: TemplateShift[]): TemplateShiftProblems {
  const problems: TemplateShiftProblems = shiftProblems(shift)
  const code = shift.code.trim()
  if (code === '') problems.code = 'חסר קוד'
  else if (!/^[A-Za-z0-9]+$/.test(code)) problems.code = 'אותיות באנגלית ומספרים'
  else if (day.filter((other) => other.code.trim() === code).length > 1) problems.code = 'הקוד כבר ביום הזה'
  return problems
}

/** The hours and the counts of any shift, of the template or of the period */
export function shiftProblems({ time, min, wanted }: Pick<Shift, 'time' | 'min' | 'wanted'>): Omit<TemplateShiftProblems, 'code'> {
  const problems: Omit<TemplateShiftProblems, 'code'> = {}
  // The same start and end is a whole day, 24 hours (as in data/medics_december.json: 13:00-13:00)
  if (!TIME.test(time)) problems.time = 'שעות לא תקינות'
  if (min > wanted) problems.wanted = 'הרצוי קטן מהמינימום'
  return problems
}

/** Whether the whole template can make shifts: no problem in any day */
export function templateIsValid(template: WeekTemplate): boolean {
  return template.days.every((day) => day.every((shift) => Object.keys(templateShiftProblems(shift, day)).length === 0))
}

/** Whether saved data has the shape of a template (as isDraftShaped: the shape, not every value) */
export function isTemplateShaped(value: unknown): value is WeekTemplate {
  if (typeof value !== 'object' || value === null) return false
  const { days } = value as Partial<WeekTemplate>
  return (
    Array.isArray(days) &&
    days.length === 7 &&
    days.every(
      (day) =>
        Array.isArray(day) &&
        day.every(
          (s: Partial<TemplateShift>) =>
            typeof s.code === 'string' &&
            typeof s.time === 'string' &&
            typeof s.min === 'number' &&
            typeof s.wanted === 'number' &&
            (s.name === undefined || typeof s.name === 'string'),
        ),
    )
  )
}
