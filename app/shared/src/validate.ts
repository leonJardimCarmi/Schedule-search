// Checks a result file at run time, against the contract's JSON Schema.
// The types (generated/result.ts) only check our own code while we write it;
// a file the user opens can be anything, so it is checked here before the
// app reads it. Used by the web site now, and by the server in stage 3.
import { Ajv2020, type ErrorObject } from 'ajv/dist/2020.js'
import schema from '../../../contract/result.schema.json' with { type: 'json' }
import type { ScheduleSearchResult } from './generated/result.ts'
import { SUPPORTED_FORMAT_VERSION } from './version.ts'

/** Why a file could not be read. The app chooses the words (A4). */
export type ResultProblem =
  | { kind: 'notJson'; detail: string }
  | { kind: 'notAResult' }
  | { kind: 'unsupportedVersion'; version: unknown }
  | { kind: 'invalid'; errors: SchemaError[] }

/** One place where the file does not match the contract. */
export interface SchemaError {
  /** Where in the file, as a JSON pointer: "/schedules/0/shifts/3/status" */
  path: string
  /** Ajv's text, in English */
  message: string
}

export type ResultCheck =
  | { ok: true; result: ScheduleSearchResult }
  | { ok: false; problem: ResultProblem }

// allErrors: report every mismatch, not only the first one.
// strictTypes off: the schema's if/then rules (which tie run.status to the
// rest of the file) leave out "type" on purpose, as JSON Schema allows, and
// Ajv's style check would print 14 warnings on every compile. Every other
// strict check stays on. The schema is the engine's to change (A2).
const ajv = new Ajv2020({ allErrors: true, strictTypes: false })
const validate = ajv.compile<ScheduleSearchResult>(schema)

/** The most errors kept, so a very wrong file does not flood the screen. */
export const MAX_ERRORS = 20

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
    const errors = (validate.errors ?? []).slice(0, MAX_ERRORS).map(toSchemaError)
    return { ok: false, problem: { kind: 'invalid', errors } }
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

function toSchemaError(error: ErrorObject): SchemaError {
  return { path: error.instancePath || '/', message: error.message ?? 'does not match' }
}
