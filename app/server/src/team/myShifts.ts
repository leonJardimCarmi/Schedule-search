// An employee's shifts in the schedule the business uses (A22, step 6.6):
// the result in use, its chosen schedule (or the hand-made one), and the
// shifts the employee's number is in. Read from the result as the engine
// wrote it (D41); nothing is worked out but which shifts are theirs.
import type { MyShifts, ScheduleSearchResult } from '@schedule-search/shared'

interface InUse {
  fileName: string
  result: ScheduleSearchResult
  chosenRank: number | null
}

export function myShifts(inUse: InUse | null, employeeId: number): MyShifts {
  if (!inUse) return { schedule: null, inProblem: false, shifts: [], summary: null }
  const { result } = inUse
  const ranked = result.schedules.find((s) => s.rank === (inUse.chosenRank ?? 1)) ?? result.schedules[0]
  const schedule = result.manual ?? ranked
  const problem = result.problem
  const period = problem ? { start: problem.period.start, end: problem.period.end } : { start: '', end: '' }
  const summary = {
    fileName: inUse.fileName,
    rank: result.manual ? null : (ranked?.rank ?? null),
    period,
  }
  if (!schedule || !problem) return { schedule: summary, inProblem: false, shifts: [], summary: null }

  const shiftsById = new Map(problem.shifts.map((shift) => [shift.id, shift]))
  const shifts = schedule.shifts.flatMap((shift) => {
    const mine = shift.staff.find((s) => s.employee === employeeId)
    const info = shiftsById.get(shift.shift)
    if (!mine || !info) return []
    return [
      {
        shift: shift.shift,
        date: info.date,
        time: info.time,
        role: info.role ?? null,
        preferred: mine.preferred,
        double: mine.double,
      },
    ]
  })
  shifts.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))

  // The engine's own numbers (D41): its summary of the employee, and each week of the layout
  const engine = schedule.employees.find((e) => e.employee === employeeId)
  const weeks = result.layout?.weeks ?? []
  const numbers = engine
    ? {
        shifts: engine.shifts.length,
        minutes: engine.minutes,
        weeks: weeks.map((week, i) => ({
          start: week.start,
          end: week.end,
          shifts: schedule.weeks[i]?.perEmployee.find((e) => e.employee === employeeId)?.shifts ?? 0,
        })),
      }
    : null
  return {
    schedule: summary,
    inProblem: problem.employees.some((e) => e.id === employeeId),
    shifts,
    summary: numbers,
  }
}
