// The checks of a problem file and a schedule file, made by Ajv while the
// program runs (the server's way); replaced in the site by the same checks
// written ahead of time, as compiled.ts is (A24). A file of their own, so the
// site loads them only when it needs them (A15).
import problemSchema from '../../../contract/problem.schema.json' with { type: 'json' }
import scheduleSchema from '../../../contract/schedule.schema.json' with { type: 'json' }
import { newAjv } from './ajv.ts'
import type { ScheduleSearchProblemInput } from './generated/problem.ts'
import type { ScheduleSearchScheduleForCheck } from './generated/schedule.ts'

const ajv = newAjv()
export const validateProblem = ajv.compile<ScheduleSearchProblemInput>(problemSchema)
export const validateSchedule = ajv.compile<ScheduleSearchScheduleForCheck>(scheduleSchema)
