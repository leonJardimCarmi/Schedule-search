// GENERATED FILE, do not edit.
// Made from contract/schedule.schema.json by app/shared/scripts/generate-types.mjs.
// To update it after the contract changes: npm run generate (in app/).

/**
 * Who works in which shift (D51): written by --save, read by --check. Shifts by id; employees by id (a number) or full name (a string). A shift left out is taken as empty, with a warning. The problem file stays the source of employees, shifts and rules.
 */
export interface ScheduleSearchScheduleForCheck {
  assignments: {
    [k: string]: (number | string)[]
  }
}
