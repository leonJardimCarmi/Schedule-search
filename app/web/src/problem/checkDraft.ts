// The check before a search (4.6, A20): everything that is wrong with the
// problem being built, in Hebrew (A4), each with the tab where it is fixed.
// Errors stop the search; warnings are said, and the search may still run.
//
// Most issues are the tabs' own checks, gathered here in one list. The
// contract's schema is the safety net under them: a place that does not
// match it and that no check here explains is still listed, with its path.
import type { SchemaError } from '@schedule-search/shared'
import { linesOutsidePeriod, workableDays } from './availability.ts'
import { periodDays, type Draft } from './draft.ts'
import { employeeProblems } from './employees.ts'
import { ruleInForce, rulesProblems, TRIP_LONGER_THAN_DAYS, type RuleKey } from './rules.ts'
import { shiftsOutsidePeriod } from './shifts.ts'
import { datesOf, shiftProblems } from './template.ts'

export type IssueTab = 'period' | 'employees' | 'shifts' | 'availability' | 'rules'

/** The tabs' names, as in BuildLayout */
export const tabLabels: Record<IssueTab, string> = {
  period: 'תקופה',
  employees: 'עובדים',
  shifts: 'משמרות',
  availability: 'זמינות',
  rules: 'חוקים',
}

export interface Issue {
  severity: 'error' | 'warning'
  tab: IssueTab
  text: string
  /** The name (aria-label) of the field to fix, when it is on the tab's page */
  field?: string
}

const ruleLabels: Partial<Record<RuleKey, string>> = {
  maxDoubleHours: 'כפולה, לכל היותר',
  tripMaxDays: 'הגעה, לכל היותר',
}

/** The tabs' own checks, over the whole problem */
export function draftIssues(draft: Draft): Issue[] {
  const issues: Issue[] = []
  const error = (tab: IssueTab, text: string, field?: string) => issues.push({ severity: 'error', tab, text, field })
  const warning = (tab: IssueTab, text: string, field?: string) => issues.push({ severity: 'warning', tab, text, field })

  // The period
  if (periodDays(draft.period) === 0) error('period', 'התקופה לא תקינה: היום האחרון לפני הראשון, או תאריך חסר', 'היום האחרון')

  // The employees
  if (draft.employees.length === 0) error('employees', 'אין עובדים')
  const ids = new Set<number>()
  for (const employee of draft.employees) {
    const who = employee.name.trim() || `עובד ${employee.id}`
    if (ids.has(employee.id)) error('employees', `המספר ${employee.id} כפול`)
    ids.add(employee.id)
    const problems = employeeProblems(employee, draft.employees)
    if (problems.name === 'חסר שם') error('employees', `לעובד ${employee.id} אין שם`, `שם, עובד ${employee.id}`)
    else if (problems.name) warning('employees', `${who}: ${problems.name}`)
    if (problems.minShifts) error('employees', `${who}: ${problems.minShifts}`, `מינימום משמרות, ${who}`)
  }

  // The shifts
  if (draft.shifts.length === 0) error('shifts', 'אין משמרות')
  const shiftIds = new Set<string>()
  for (const shift of draft.shifts) {
    if (shiftIds.has(shift.id)) error('shifts', `המשמרת ${shift.id} מופיעה פעמיים`)
    shiftIds.add(shift.id)
    const problems = shiftProblems(shift)
    if (problems.time) error('shifts', `${shift.id}: ${problems.time}`)
    if (problems.wanted) error('shifts', `${shift.id}: ${problems.wanted}`)
  }
  const outside = shiftsOutsidePeriod(draft).length
  if (outside > 0) error('shifts', `${outside} משמרות מחוץ לתקופה`)

  // The availability
  const dates = datesOf(draft.period)
  const without = draft.employees.filter((e) => workableDays(e, dates) === 0)
  if (without.length > 0 && dates.length > 0) {
    warning('availability', `בלי אף יום זמין, ולא ישובצו: ${without.map((e) => e.name.trim() || `עובד ${e.id}`).join(', ')}`)
  }
  const linesOutside = linesOutsidePeriod(draft)
  if (linesOutside > 0) warning('availability', `${linesOutside} שורות זמינות מחוץ לתקופה (המנוע מתעלם מהן)`)

  // The rules
  for (const [key, text] of Object.entries(rulesProblems(draft)) as [RuleKey, string][]) {
    if (text === TRIP_LONGER_THAN_DAYS) warning('rules', `${ruleLabels[key] ?? key}: ${text}`)
    else error('rules', `${ruleLabels[key] ?? key}: ${text}`, ruleLabels[key])
  }
  issues.push(...longShiftIssues(draft))
  return issues
}

/** A shift's length in minutes: an end before the start goes past midnight, the same is 24 hours */
export function shiftMinutes(time: string): number {
  const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
  const length = (minutes(time.slice(6)) - minutes(time.slice(0, 5)) + 1440) % 1440
  return length === 0 ? 1440 : length
}

/**
 * Shifts too long for the double rules (D16): a block of work longer than
 * doubleAboveHours is a double, a double needs the employee's approval in
 * their availability, and is never longer than maxDoubleHours. One shift
 * alone is a block, so these shifts can get nobody, and the search finds no
 * schedule. Warnings, not errors: the engine takes the problem (A20).
 */
function longShiftIssues(draft: Draft): Issue[] {
  const issues: Issue[] = []
  const valid = draft.shifts.filter((s) => !shiftProblems(s).time)
  const doubleAbove = ruleInForce(draft, 'doubleAboveHours')! * 60
  const maxDouble = ruleInForce(draft, 'maxDoubleHours')! * 60
  const tooLong = valid.filter((s) => shiftMinutes(s.time) > maxDouble)
  if (tooLong.length > 0) {
    issues.push({
      severity: 'warning',
      tab: 'rules',
      text: `${longText(tooLong.length)} מ"כפולה, לכל היותר" (${maxDouble / 60} שעות), ולכן אף עובד לא יוכל לעבוד ${tooLong.length === 1 ? 'בה' : 'בהן'}${examples(tooLong)}`,
      field: 'כפולה, לכל היותר',
    })
  }
  const approved = draft.employees.some((e) => e.availability?.some((l) => l.double))
  const doubles = valid.filter((s) => shiftMinutes(s.time) > doubleAbove && shiftMinutes(s.time) <= maxDouble)
  if (doubles.length > 0 && !approved) {
    issues.push({
      severity: 'warning',
      tab: 'rules',
      text: `${longText(doubles.length)} מ"רצף ארוך מזה הוא כפולה" (${doubleAbove / 60} שעות), ולכן כל שיבוץ ${doubles.length === 1 ? 'בה' : 'בהן'} הוא כפולה, ואף עובד לא אישר כפולה בזמינות${examples(doubles)}`,
      field: 'רצף ארוך מזה הוא כפולה',
    })
  }
  return issues
}

/** "משמרת אחת ארוכה", "3 משמרות ארוכות" */
const longText = (n: number) => (n === 1 ? 'משמרת אחת ארוכה' : `${n} משמרות ארוכות`)
const examples = (shifts: { id: string; time: string }[]) =>
  ` (למשל ${shifts.slice(0, 3).map((s) => `${s.id} ${s.time}`).join(', ')})`

/** The tab a place in the file belongs to, by its JSON pointer: "/employees/2/availability/0" */
export function tabOfPath(path: string): IssueTab {
  if (/^\/employees\/\d+\/availability/.test(path)) return 'availability'
  if (path.startsWith('/employees')) return 'employees'
  if (path.startsWith('/shifts')) return 'shifts'
  if (path.startsWith('/rules') || path.startsWith('/weights')) return 'rules'
  return 'period'
}

/**
 * The schema's errors, as issues, when the tabs' checks found no error: then
 * the schema has found something they do not know, and it is said as it is.
 * When they did find errors, those explain it in better words.
 */
export function schemaIssues(errors: SchemaError[], tabErrors: number): Issue[] {
  if (tabErrors > 0) return []
  return errors.map((e) => ({
    severity: 'error' as const,
    tab: tabOfPath(e.path),
    text: `לא תואם לחוזה: ${e.path}: ${e.message}`,
  }))
}
