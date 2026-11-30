// GENERATED FILE, do not edit.
// Made from contract/result.schema.json by app/shared/scripts/generate-types.mjs.
// To update it after the contract changes: npm run generate (in app/).

/**
 * What schedule_search writes with --json (DECISIONS D57-D67). Every field is described in contract/CONTRACT.md. Strict on purpose: an unknown field is an error, so a mistake in the engine's writer is caught (D62).
 */
export type ScheduleSearchResult = {
  formatVersion: 1
  run: Run
  problem?: Problem
  layout?: Layout
  shortages?: Shortage[]
  schedules: Schedule[]
  diagnostics: Diagnostic[]
  manual?: Manual
  comparison?: Comparison
  explanation?: Explanation
}
export type Run = {
  status: 'found' | 'noSchedule' | 'limitReached' | 'checked' | 'inputError'
  exitCode: 0 | 1 | 2 | 3 | 4
  mode?: 'best' | 'first' | 'check'
  complete?: boolean
  nodes?: Count
  ms?: number
  /**
   * Why the search stopped before checking everything: --time-limit, --max-nodes, or a stop request (Ctrl+C, "stop" on stdin) (D67)
   */
  stopped?: 'time' | 'nodes' | 'request'
  improvements?: Count
  pruned?: Count
  startBound?: Score
  options?: {
    top?: number
    minDiff?: number
    timeLimit?: number
    maxNodes?: number
  }
}
export type Count = number
export type IsoDate = string
export type EmployeeId = number
export type ShiftId = string
export type Time = string
export type ShiftIds = ShiftId[]
export type ScheduleRules = {
  name: string
  level: 'medium' | 'soft'
  violations: Count
  weight: Count
  penalty: Count
  description: string
}[]
export type ScheduleShifts = {
  shift: ShiftId
  status: 'full' | 'belowWanted' | 'belowMin'
  staff: {
    employee: EmployeeId
    preferred: boolean
    double: boolean
    /**
     * Only in "manual": this assignment breaks availability, a role or a hard rule
     */
    breaksRule?: boolean
  }[]
}[]
export type ScheduleEmployees = {
  employee: EmployeeId
  shifts: ShiftIds
  minutes: Count
  belowMinShifts?: number
}[]
export type ScheduleWeeks = {
  shifts: Count
  full: Count
  belowWanted: Count
  belowMin: Count
  perEmployee: {
    employee: EmployeeId
    shifts: Count
  }[]
}[]
export type EmployeeIds = EmployeeId[]

export interface Score {
  medium: Count
  soft: Count
}
export interface Problem {
  period: {
    start: IsoDate
    end: IsoDate
  }
  employees: {
    id: EmployeeId
    name: string
    roles: string[]
    minShifts?: Count
    maxShifts?: Count
  }[]
  shifts: {
    id: ShiftId
    date: IsoDate
    time: Time
    minutes: number
    min: Count
    wanted: Count
    role?: string
    kind: Count
  }[]
}
export interface Layout {
  kinds: {
    time: Time
    role?: string
  }[]
  weeks: {
    start: IsoDate
    end: IsoDate
    /**
     * @minItems 7
     * @maxItems 7
     */
    days: [
      {
        date: IsoDate
        inPeriod: boolean
      },
      {
        date: IsoDate
        inPeriod: boolean
      },
      {
        date: IsoDate
        inPeriod: boolean
      },
      {
        date: IsoDate
        inPeriod: boolean
      },
      {
        date: IsoDate
        inPeriod: boolean
      },
      {
        date: IsoDate
        inPeriod: boolean
      },
      {
        date: IsoDate
        inPeriod: boolean
      }
    ]
    /**
     * cells[kind][day]: the shifts of that row on that day, Sunday first
     */
    cells: [ShiftIds, ShiftIds, ShiftIds, ShiftIds, ShiftIds, ShiftIds, ShiftIds][]
  }[]
}
export interface Shortage {
  shift: ShiftId
  needed: Count
  candidates: Count
  available: Count
  reason: 'nobodyAvailable' | 'missingRole' | 'tooFewAvailable'
}
export interface Schedule {
  rank: number
  score: Score
  rules: ScheduleRules
  shifts: ScheduleShifts
  employees: ScheduleEmployees
  weeks: ScheduleWeeks
  vsBest?: {
    differences: number
    changes: {
      shift: ShiftId
      out: EmployeeIds
      in: EmployeeIds
    }[]
  }
}
export interface Diagnostic {
  severity: 'error' | 'warning'
  where: string
  message: string
}
export interface Manual {
  score: Score
  rules: ScheduleRules
  shifts: ScheduleShifts
  employees: ScheduleEmployees
  weeks: ScheduleWeeks
  violations: {
    shift: ShiftId
    employee: EmployeeId
    kind: 'availability' | 'role' | 'rule'
    rule?: string
    why?: string
  }[]
  overStaffed: {
    shift: ShiftId
    staff: Count
    wanted: Count
  }[]
}
export interface Comparison {
  mine: Score
  engine: Score
  differences: Count
  rules: {
    name: string
    level: 'medium' | 'soft'
    weight: Count
    mine: Count
    engine: Count
  }[]
  changes: {
    shift: ShiftId
    out: EmployeeIds
    in: EmployeeIds
  }[]
}
export interface Explanation {
  employee: EmployeeId
  shift: ShiftId
  against: 'best' | 'manual'
  canWork: boolean
  alreadyWorks: boolean
  availability: 'no' | 'yes' | 'preferred'
  roleOk: boolean
  rules: {
    name: string
    whyNot?: string
  }[]
  staff: EmployeeIds
}
