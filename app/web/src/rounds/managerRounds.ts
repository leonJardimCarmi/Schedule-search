// A round from the manager's side (A25, step 7.3), as pure functions: the
// shifts it keeps when it opens, and what was sent, put into the problem.
import { answersToLines, type RoundShift, type Submission } from '@schedule-search/shared'
import type { AvailabilityLine } from '../problem/availability.ts'
import type { Draft } from '../problem/draft.ts'
import { shiftId, weekday, type WeekTemplate } from '../problem/template.ts'

/**
 * The problem's shifts in its period, in its order, as the employees will
 * see them: each with the name its code has in the weekly template that day
 * ("1202-M" on a Wednesday: the name of M on Wednesday). A shift added by
 * hand (X1), or whose code the template does not have, has no name, and the
 * employees see its hours.
 */
export function roundShiftsOf(draft: Draft, template: WeekTemplate): RoundShift[] {
  const { start, end } = draft.period
  return draft.shifts
    .filter((shift) => shift.date >= start && shift.date <= end)
    .map((shift) => {
      const code = shift.id.slice(shift.id.lastIndexOf('-') + 1)
      const name =
        shiftId(shift.date, code) === shift.id
          ? template.days[weekday(shift.date)]?.find((s) => s.code === code)?.name
          : undefined
      return {
        id: shift.id,
        date: shift.date,
        time: shift.time,
        ...(name && { name }),
        ...(shift.role && { role: shift.role }),
      }
    })
}

/**
 * Puts what was sent into the problem (the user's choice): an employee who
 * sent gets exactly what they sent on the dates of the round, instead of the
 * lines they had there; their lines on other dates stay. An employee who did
 * not send stays as they are. Returns the problem, and who was put in.
 */
export function putIntoProblem(
  draft: Draft,
  round: { period: { start: string; end: string }; shifts: RoundShift[] },
  submissions: Submission[],
): { draft: Draft; put: number[] } {
  const sent = new Map(submissions.map((s) => [s.employeeId, s]))
  const inRound = (line: AvailabilityLine) => line.date >= round.period.start && line.date <= round.period.end
  const put: number[] = []
  const employees = draft.employees.map((employee) => {
    const submission = sent.get(employee.id)
    if (!submission) return employee
    put.push(employee.id)
    const kept = (employee.availability ?? []).filter((line) => !inRound(line))
    const availability = [...kept, ...answersToLines(round.shifts, submission)].sort((a, b) =>
      a.date.localeCompare(b.date),
    )
    const { availability: _old, ...rest } = employee
    return availability.length > 0 ? { ...rest, availability } : rest
  })
  return { draft: { ...draft, employees }, put }
}

/** What one submission says, in short: "✓ 5 · ★ 2 · כפולה ביום 1 · שעות ב־2 ימים" */
export function submissionSummary({ answers, days }: Pick<Submission, 'answers' | 'days'>): string {
  const count = (type: string) => answers.filter((a) => a.type === type).length
  const doubles = days.filter((d) => d.double).length
  const hours = days.filter((d) => d.hours?.length).length
  const daysText = (n: number) => (n === 1 ? 'ביום אחד' : `ב־${n} ימים`)
  const parts = [`✓ ${count('available')}`, `★ ${count('preferred')}`]
  if (doubles) parts.push(`כפולה ${daysText(doubles)}`)
  if (hours) parts.push(`שעות ${daysText(hours)}`)
  return parts.join(' · ')
}
