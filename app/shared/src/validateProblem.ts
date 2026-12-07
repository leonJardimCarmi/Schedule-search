// Checks the engine's inputs: a problem file against contract/problem.schema.json,
// before the server runs the engine on it (A13), and a hand-made schedule
// against contract/schedule.schema.json, before it is checked (--check, A21). What a schema cannot check
// (a date that does not exist, a duplicate id, min above wanted) the engine
// checks itself, and reports in the result's diagnostics (CONTRACT.md, "The inputs").
//
// Its own entry point, "@schedule-search/shared/problem", and not in index.ts:
// the site loads it only when it needs it (A18), so it is not in the first page.
import schema from '../../../contract/problem.schema.json' with { type: 'json' }
import scheduleSchema from '../../../contract/schedule.schema.json' with { type: 'json' }
import { newAjv, toSchemaErrors, type SchemaError } from './ajv.ts'
import type { ScheduleSearchProblemInput } from './generated/problem.ts'
import type { ScheduleSearchScheduleForCheck } from './generated/schedule.ts'

export type ProblemCheck = { ok: true; problem: ScheduleSearchProblemInput } | { ok: false; errors: SchemaError[] }

const ajv = newAjv()
const validate = ajv.compile<ScheduleSearchProblemInput>(schema)
const validateSchedule = ajv.compile<ScheduleSearchScheduleForCheck>(scheduleSchema)

export function checkProblem(data: unknown): ProblemCheck {
  return validate(data) ? { ok: true, problem: data } : { ok: false, errors: toSchemaErrors(validate.errors) }
}

export type ScheduleFileCheck =
  | { ok: true; schedule: ScheduleSearchScheduleForCheck }
  | { ok: false; errors: SchemaError[] }

/** A hand-made schedule, { assignments: { "SUN-M": [104, "Dana Levi"] } } (D51) */
export function checkScheduleFile(data: unknown): ScheduleFileCheck {
  return validateSchedule(data)
    ? { ok: true, schedule: data }
    : { ok: false, errors: toSchemaErrors(validateSchedule.errors) }
}
