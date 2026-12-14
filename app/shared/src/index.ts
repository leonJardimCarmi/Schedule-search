// The contract between the engine and the app, as TypeScript types (D55).
// Everything comes from the generated file; the names below are only
// shortcuts to parts of it, so no type of the contract is written by hand.
// Two things have no schema and are written by hand: the engine's progress
// lines (progress.ts), and the app's own messages between the server and
// the site (api.ts).
import type { Layout, Problem, Schedule } from './generated/result.ts'

export type * from './generated/result.ts'
export { SUPPORTED_FORMAT_VERSION } from './version.ts'
export { PROGRESS_EVENTS, type ProgressEvent, type ProgressEventName } from './progress.ts'
export type * from './api.ts'
export { DOCUMENT_KINDS } from './api.ts'
export { answersToLines } from './availability.ts'
export { MAX_ERRORS, type SchemaError } from './ajv.ts'
export { checkResult, readResult, type ResultCheck, type ResultProblem } from './validate.ts'
// The problem file (the engine's input) has names of its own that clash with
// the result's (Employee, Shift), so its types are under "input":
// input.Employee, input.Availability, and ProblemInput for the whole file.
export type * as input from './generated/problem.ts'
export type { ScheduleSearchProblemInput as ProblemInput } from './generated/problem.ts'
/** A hand-made schedule, as --check reads it (D51) */
export type { ScheduleSearchScheduleForCheck as ScheduleFile } from './generated/schedule.ts'

export type Employee = Problem['employees'][number]
export type Shift = Problem['shifts'][number]
export type Kind = Layout['kinds'][number]
export type LayoutWeek = Layout['weeks'][number]
export type ScheduleShift = Schedule['shifts'][number]
export type StaffMember = ScheduleShift['staff'][number]
export type EmployeeSummary = Schedule['employees'][number]
export type WeekSummary = Schedule['weeks'][number]
/**
 * What a schedule's table and summaries show: one of the engine's schedules,
 * or the hand-made one of a check ("manual", same form, without rank and
 * vsBest, D51). The pages show either the same way.
 */
export type ShownSchedule = Pick<Schedule, 'score' | 'rules' | 'shifts' | 'employees' | 'weeks'> & {
  vsBest?: Schedule['vsBest']
}
