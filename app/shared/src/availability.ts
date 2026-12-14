// From what an employee sent to a round (A25, step 7.2b) to the problem's
// availability lines (D5). The site uses it to put the answers in the problem
// (7.3), and the server's tests check it against the engine's rules.
import type { AvailabilityLine, RoundShift, Submission } from './api.ts'

/**
 * A line for each shift they can work, with the shift's own hours: the
 * engine needs a line that covers the whole shift, and this one is exactly
 * it. "unavailable" gives no line: with no line the engine does not assign
 * them either (availability is opt-in), and an unavailable line would also
 * block a neighbouring shift that overlaps it. A shift that is no longer in
 * the round is skipped. The lines are in the round's order of shifts.
 */
export function answersToLines(
  shifts: RoundShift[],
  { answers, days }: Pick<Submission, 'answers' | 'days'>,
): AvailabilityLine[] {
  const typeOf = new Map(answers.map((answer) => [answer.shift, answer.type]))
  const doubles = new Set(days.filter((day) => day.double).map((day) => day.date))
  return shifts.flatMap((shift): AvailabilityLine[] => {
    const type = typeOf.get(shift.id)
    if (type !== 'available' && type !== 'preferred') return []
    return [{ date: shift.date, time: shift.time, type, ...(doubles.has(shift.date) && { double: true }) }]
  })
}
