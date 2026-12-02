// Checks a problem file (the engine's input) against contract/problem.schema.json,
// before the server runs the engine on it (A13). What a schema cannot check
// (a date that does not exist, a duplicate id, min above wanted) the engine
// checks itself, and reports in the result's diagnostics (CONTRACT.md, "The inputs").
//
// Its own entry point, "@schedule-search/shared/problem", and not in index.ts:
// the web site does not check problems yet, so it does not carry this schema.
import schema from '../../../contract/problem.schema.json' with { type: 'json' }
import { newAjv, toSchemaErrors, type SchemaError } from './ajv.ts'
import type { ScheduleSearchProblemInput } from './generated/problem.ts'

export type ProblemCheck = { ok: true; problem: ScheduleSearchProblemInput } | { ok: false; errors: SchemaError[] }

const validate = newAjv().compile<ScheduleSearchProblemInput>(schema)

export function checkProblem(data: unknown): ProblemCheck {
  return validate(data) ? { ok: true, problem: data } : { ok: false, errors: toSchemaErrors(validate.errors) }
}
