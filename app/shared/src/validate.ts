// Checks a result file at run time, against the contract's JSON Schema.
// The types (generated/result.ts) only check our own code while we write it;
// a file the user opens can be anything, so it is checked here before the
// app reads it. Used by the web site, and by the server for what the engine
// writes (A13).
import schema from '../../../contract/result.schema.json' with { type: 'json' }
import { newAjv, toSchemaErrors, type SchemaError } from './ajv.ts'
import type { ScheduleSearchResult } from './generated/result.ts'
import { SUPPORTED_FORMAT_VERSION } from './version.ts'

/** Why a file could not be read. The app chooses the words (A4). */
export type ResultProblem =
  | { kind: 'notJson'; detail: string }
  | { kind: 'notAResult' }
  | { kind: 'unsupportedVersion'; version: unknown }
  | { kind: 'invalid'; errors: SchemaError[] }

export type ResultCheck =
  | { ok: true; result: ScheduleSearchResult }
  | { ok: false; problem: ResultProblem }

const validate = newAjv().compile<ScheduleSearchResult>(schema)

/** Checks data that was already parsed (for example an imported JSON). */
export function checkResult(data: unknown): ResultCheck {
  if (typeof data !== 'object' || data === null || !('formatVersion' in data)) {
    return { ok: false, problem: { kind: 'notAResult' } }
  }
  // The version first: a newer file would also fail the schema, but
  // "made by a newer engine" is the message that helps the user
  if (data.formatVersion !== SUPPORTED_FORMAT_VERSION) {
    return { ok: false, problem: { kind: 'unsupportedVersion', version: data.formatVersion } }
  }
  if (!validate(data)) {
    return { ok: false, problem: { kind: 'invalid', errors: toSchemaErrors(validate.errors) } }
  }
  return { ok: true, result: data }
}

/** Checks the text of a file: first that it is JSON, then the contract. */
export function readResult(text: string): ResultCheck {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch (error) {
    return { ok: false, problem: { kind: 'notJson', detail: String(error) } }
  }
  return checkResult(data)
}
