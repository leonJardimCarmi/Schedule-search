// The engine's progress lines (--progress), as contract/CONTRACT.md describes
// them in "Progress and stopping". The contract has no JSON Schema for these
// lines, so this is the one type here written by hand: keep it in step with
// CONTRACT.md when the engine changes.
import type { Run, Score } from './generated/result.ts'

export type ProgressEvent =
  /** The search starts */
  | { event: 'start'; mode: 'best' | 'first'; shifts: number; employees: number }
  /** A schedule entered the list of good schedules (place 0 = the new best) */
  | { event: 'improved'; nodes: number; ms: number; score: Score; place: number }
  /** --first: the first legal schedule; the search ends */
  | { event: 'found'; nodes: number; ms: number }
  /** About once a second while searching; best is missing until a schedule is found */
  | { event: 'tick'; nodes: number; ms: number; best?: Score }
  /** The search ended; the result follows */
  | {
      event: 'done'
      status: Run['status']
      nodes: number
      ms: number
      complete?: boolean
      stopped?: Run['stopped']
    }

export type ProgressEventName = ProgressEvent['event']

export const PROGRESS_EVENTS: readonly ProgressEventName[] = [
  'start',
  'improved',
  'found',
  'tick',
  'done',
]
