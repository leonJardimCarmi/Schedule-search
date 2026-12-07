import type { ScheduleSearchResult } from '@schedule-search/shared'
import { describe, expect, it } from 'vitest'
import weekResult from '../../../../contract/examples/example_week.result.json'
import week from '../../../../data/example_week.json'
import type { Draft } from '../problem/draft.ts'
import {
  assign,
  assignmentCount,
  emptyFor,
  fromSchedule,
  mismatch,
  move,
  toScheduleFile,
  unassign,
} from './handMade.ts'

const result = weekResult as unknown as ScheduleSearchResult
const draft = week as Draft
const best = fromSchedule(result.schedules[0], 'example_week.result.json')

describe('the hand-made schedule', () => {
  it('starts as a schedule of the engine: the same people in the same shifts', () => {
    expect(best.from).toEqual({ name: 'example_week.result.json', rank: 1 })
    expect(best.assignments).toEqual({
      'SUN-M': [104, 101],
      'SUN-E': [102],
      'SUN-N': [103],
      'MON-M': [101],
      'MON-E': [104],
      'MON-N': [103],
      'TUE-M': [102],
      'TUE-E': [102],
    })
    expect(assignmentCount(best)).toBe(9)
  })

  it('or empty: every shift of the problem, with nobody', () => {
    const empty = emptyFor(draft)
    expect(Object.keys(empty.assignments)).toEqual(draft.shifts.map((s) => s.id))
    expect(assignmentCount(empty)).toBe(0)
  })

  it('assign, unassign, and move (one change); nobody twice in a shift', () => {
    expect(assign(best, 'MON-M', 102).assignments['MON-M']).toEqual([101, 102])
    expect(assign(best, 'MON-M', 101)).toBe(best)
    expect(unassign(best, 'SUN-M', 104).assignments['SUN-M']).toEqual([101])
    const moved = move(best, 'SUN-E', 'MON-E', 102)
    expect(moved.assignments['SUN-E']).toEqual([])
    expect(moved.assignments['MON-E']).toEqual([104, 102])
    expect(move(best, 'SUN-E', 'SUN-E', 102)).toBe(best)
  })

  it('a schedule of another problem: the shifts and employees this problem does not have', () => {
    const other = assign({ ...best, assignments: { ...best.assignments, '1202-M': [301] } }, 'SUN-M', 999)
    expect(mismatch(draft, other)).toEqual({ unknownShifts: ['1202-M'], unknownEmployees: [301, 999] })
    expect(mismatch(draft, best)).toEqual({ unknownShifts: [], unknownEmployees: [] })
  })

  it('as the engine file: every shift of the problem, in its order, and nothing it does not have', () => {
    const other = {
      ...unassign(best, 'TUE-E', 102),
      assignments: { ...unassign(best, 'TUE-E', 102).assignments, X: [101] },
    }
    const file = toScheduleFile(draft, assign(other, 'SUN-N', 999))
    expect(Object.keys(file.assignments)).toEqual(draft.shifts.map((s) => s.id))
    expect(file.assignments['TUE-E']).toEqual([])
    expect(file.assignments['SUN-N']).toEqual([103])
  })
})
