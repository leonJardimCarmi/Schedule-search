// Lookups the table needs, built once per schedule: the contract keeps
// shifts and people in lists, and the table asks for them by id.
import type { Problem, ShownSchedule, ScheduleShift, Shift } from '@schedule-search/shared'

export interface ScheduleIndex {
  shift: (id: string) => Shift
  /** The shift in this schedule: its status and who works it */
  assignment: (id: string) => ScheduleShift
  /** Whether this shift differs from the best schedule (vsBest, step 2.4) */
  changed: (id: string) => boolean
  /** Who works this shift here but not in the best schedule */
  entered: (id: string) => ReadonlySet<number>
}

const nobody: ReadonlySet<number> = new Set()

export function indexSchedule(problem: Problem, schedule: ShownSchedule): ScheduleIndex {
  const shifts = new Map(problem.shifts.map((s) => [s.id, s]))
  const assignments = new Map(schedule.shifts.map((s) => [s.shift, s]))
  // The best schedule has no vsBest, so nothing in it is a change
  const changes = new Map(
    (schedule.vsBest?.changes ?? []).map((c) => [c.shift, new Set(c.in)] as const),
  )
  // The schema does not tie ids together; the engine's check_contract.py does
  const missing = (id: string): never => {
    throw new Error(`shift ${id} is in the layout but not in the result`)
  }
  return {
    shift: (id) => shifts.get(id) ?? missing(id),
    assignment: (id) => assignments.get(id) ?? missing(id),
    changed: (id) => changes.has(id),
    entered: (id) => changes.get(id) ?? nobody,
  }
}
