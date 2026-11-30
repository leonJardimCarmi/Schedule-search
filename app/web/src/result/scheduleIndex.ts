// Lookups the table needs, built once per schedule: the contract keeps
// shifts and people in lists, and the table asks for them by id.
import type { Schedule, ScheduleShift, Shift, Problem } from '@schedule-search/shared'

export interface ScheduleIndex {
  shift: (id: string) => Shift
  /** Who works a shift in this schedule, in the contract's order */
  staffOf: (id: string) => ScheduleShift['staff']
}

export function indexSchedule(problem: Problem, schedule: Schedule): ScheduleIndex {
  const shifts = new Map(problem.shifts.map((s) => [s.id, s]))
  const staff = new Map(schedule.shifts.map((s) => [s.shift, s.staff]))
  return {
    shift: (id) => {
      const shift = shifts.get(id)
      // The schema does not tie ids together; the engine's check_contract.py does
      if (!shift) throw new Error(`shift ${id} is in the layout but not in problem.shifts`)
      return shift
    },
    staffOf: (id) => staff.get(id) ?? [],
  }
}
