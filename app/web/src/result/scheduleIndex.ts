// Lookups the table needs, built once per schedule: the contract keeps
// shifts and people in lists, and the table asks for them by id.
import type { Problem, Schedule, ScheduleShift, Shift } from '@schedule-search/shared'

export interface ScheduleIndex {
  shift: (id: string) => Shift
  /** The shift in this schedule: its status and who works it */
  assignment: (id: string) => ScheduleShift
}

export function indexSchedule(problem: Problem, schedule: Schedule): ScheduleIndex {
  const shifts = new Map(problem.shifts.map((s) => [s.id, s]))
  const assignments = new Map(schedule.shifts.map((s) => [s.shift, s]))
  // The schema does not tie ids together; the engine's check_contract.py does
  const missing = (id: string): never => {
    throw new Error(`shift ${id} is in the layout but not in the result`)
  }
  return {
    shift: (id) => shifts.get(id) ?? missing(id),
    assignment: (id) => assignments.get(id) ?? missing(id),
  }
}
