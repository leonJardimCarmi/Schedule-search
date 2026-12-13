// The JSON Schema checker that both checks share (validate.ts for results,
// validateProblem.ts for problems), so they read the contract the same way.
import { Ajv2020, type ErrorObject } from 'ajv/dist/2020.js'

/** One place where a file does not match the contract. */
export interface SchemaError {
  /** Where in the file, as a JSON pointer: "/schedules/0/shifts/3/status" */
  path: string
  /** Ajv's text, in English */
  message: string
}

/** The most errors kept, so a very wrong file does not flood the screen. */
export const MAX_ERRORS = 20

// allErrors: report every mismatch, not only the first one.
// strictTypes off: the result schema's if/then rules (which tie run.status
// to the rest of the file) leave out "type" on purpose, as JSON Schema
// allows, and Ajv's style check would print 14 warnings on every compile.
// Every other strict check stays on. The schemas are the engine's (A2).
export const AJV_OPTIONS = { allErrors: true, strictTypes: false } as const

export function newAjv(): Ajv2020 {
  return new Ajv2020(AJV_OPTIONS)
}

export function toSchemaErrors(errors: ErrorObject[] | null | undefined): SchemaError[] {
  return (errors ?? [])
    .slice(0, MAX_ERRORS)
    .map((error) => ({ path: error.instancePath || '/', message: error.message ?? 'does not match' }))
}
