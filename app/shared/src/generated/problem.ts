// GENERATED FILE, do not edit.
// Made from contract/problem.schema.json by app/shared/scripts/generate-types.mjs.
// To update it after the contract changes: npm run generate (in app/).

export type IsoDate = string
export type Time = string

/**
 * The input file of schedule_search: the period, the employees with their availability, the shifts, and the business's rules (DECISIONS section 2, D3-D5, D13-D17, D28, D49). Stricter than the engine, which only warns about an unknown field: an app that writes this file should not write one. Checks across fields (duplicate ids, min above wanted, a shift outside the period, minShifts above maxShifts) are done by the engine and reported in "diagnostics". See contract/CONTRACT.md.
 */
export interface ScheduleSearchProblemInput {
  period: {
    start: IsoDate
    end: IsoDate
  }
  employees: Employee[]
  shifts: Shift[]
  rules?: Rules
  /**
   * Soft-rule weights by rule name (D28); 0 turns a rule off
   */
  weights?: {
    [k: string]: number
  }
}
export interface Employee {
  id: number
  name: string
  /**
   * Hard: never more shifts than this (a double counts as two, D19)
   */
  maxShifts?: number
  /**
   * Soft: a wish, scored when not met (D22)
   */
  minShifts?: number
  roles?: string[]
  availability?: Availability[]
}
/**
 * One line of availability. Without "time" it is the whole day. A shift needs one available or preferred line that covers all of it; unavailable wins (D5).
 */
export interface Availability {
  date: IsoDate
  time?: Time
  type: 'available' | 'preferred' | 'unavailable'
  /**
   * Approves a double inside this line (D16)
   */
  double?: boolean
}
export interface Shift {
  id: string
  date: IsoDate
  time: Time
  min: number
  wanted: number
  role?: string
}
/**
 * Every field is optional, with the default in DECISIONS section 2.4
 */
export interface Rules {
  minRestHours?: number
  blockGapMinutes?: number
  doubleAboveHours?: number
  maxDoubleHours?: number
  maxConsecutiveDays?: number
  nightWindow?: Time
  nightMinHours?: number
  tripMinDays?: number
  tripMaxDays?: number
}
