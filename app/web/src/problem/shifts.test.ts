import { describe, expect, it } from 'vitest'
import type { Draft } from './draft.ts'
import { addShift, removeShiftsOutsidePeriod, shiftsByDate, shiftsOutsidePeriod, updateShift } from './shifts.ts'

const draft: Draft = {
  period: { start: '2026-12-01', end: '2026-12-02' },
  employees: [],
  shifts: [
    { id: '1201-M', date: '2026-12-01', time: '07:00-15:00', min: 1, wanted: 1, role: 'guard' },
    { id: '1202-M', date: '2026-12-02', time: '07:00-15:00', min: 1, wanted: 1 },
    { id: '1203-M', date: '2026-12-03', time: '07:00-15:00', min: 1, wanted: 1 },
  ],
}

describe('the shifts of the period', () => {
  it('a shift added on a date comes after that date, with a free id', () => {
    const once = addShift(draft, '2026-12-01')
    const twice = addShift(once, '2026-12-01')
    expect(twice.shifts.map((s) => s.id)).toEqual(['1201-M', '1201-X1', '1201-X2', '1202-M', '1203-M'])
  })

  it('a role that is emptied is left out: the shift is open to everyone', () => {
    expect(updateShift(draft, '1201-M', { role: undefined, wanted: 2 }).shifts[0]).toStrictEqual({
      id: '1201-M',
      date: '2026-12-01',
      time: '07:00-15:00',
      min: 1,
      wanted: 2,
    })
  })

  it('the shifts outside the period, and removing them', () => {
    expect(shiftsOutsidePeriod(draft).map((s) => s.id)).toEqual(['1203-M'])
    expect(removeShiftsOutsidePeriod(draft).shifts.map((s) => s.id)).toEqual(['1201-M', '1202-M'])
  })

  it('grouped by date, in order', () => {
    expect(shiftsByDate(addShift(draft, '2026-12-02').shifts).map(([date, s]) => [date, s.length])).toEqual([
      ['2026-12-01', 1],
      ['2026-12-02', 2],
      ['2026-12-03', 1],
    ])
  })
})
