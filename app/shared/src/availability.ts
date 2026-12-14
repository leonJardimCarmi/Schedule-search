// From what an employee sent to a round (A25, step 7.2b) to the problem's
// availability lines (D5). The site uses it to put the answers in the problem
// (7.3), and the server's tests check it against the engine's rules.
import type { AvailabilityLine, RoundShift, Submission } from './api.ts'

/**
 * A line for each shift they can work, with the shift's own hours: the
 * engine needs a line that covers the whole shift, and this one is exactly
 * it. A shift with no answer gets no line, so the engine does not put them
 * in it (availability is opt-in). The hours they gave for a day become
 * "available" lines too: they only add shifts, never block one. A day where
 * a double is fine puts "double" on all its lines. A shift that is no longer
 * in the round is skipped. The lines are in date order, the shifts first.
 */
export function answersToLines(
  shifts: RoundShift[],
  { answers, days }: Pick<Submission, 'answers' | 'days'>,
): AvailabilityLine[] {
  const typeOf = new Map(answers.map((answer) => [answer.shift, answer.type]))
  const doubles = new Set(days.filter((day) => day.double).map((day) => day.date))
  const double = (date: string) => (doubles.has(date) ? { double: true } : {})
  const fromShifts = shifts.flatMap((shift): AvailabilityLine[] => {
    const type = typeOf.get(shift.id)
    return type ? [{ date: shift.date, time: shift.time, type, ...double(shift.date) }] : []
  })
  const fromHours = days.flatMap(({ date, hours = [] }) =>
    hours.map((time): AvailabilityLine => ({ date, time, type: 'available', ...double(date) })),
  )
  // A stable sort: in each date the shifts' lines stay first, in the round's order
  return [...fromShifts, ...fromHours].sort((a, b) => a.date.localeCompare(b.date))
}
