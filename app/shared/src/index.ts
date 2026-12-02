// The contract between the engine and the app, as TypeScript types (D55).
// Everything comes from the generated file; the names below are only
// shortcuts to parts of it, so no type here is written by hand. The one
// exception is the engine's progress lines, which have no schema (progress.ts).
import type { Layout, Problem, Schedule } from './generated/result.ts'

export type * from './generated/result.ts'
export { SUPPORTED_FORMAT_VERSION } from './version.ts'
export { PROGRESS_EVENTS, type ProgressEvent, type ProgressEventName } from './progress.ts'
export {
  checkResult,
  MAX_ERRORS,
  readResult,
  type ResultCheck,
  type ResultProblem,
  type SchemaError,
} from './validate.ts'

export type Employee = Problem['employees'][number]
export type Shift = Problem['shifts'][number]
export type Kind = Layout['kinds'][number]
export type LayoutWeek = Layout['weeks'][number]
export type ScheduleShift = Schedule['shifts'][number]
export type StaffMember = ScheduleShift['staff'][number]
export type EmployeeSummary = Schedule['employees'][number]
export type WeekSummary = Schedule['weeks'][number]
