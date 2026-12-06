import { describe, expect, it } from 'vitest'
import {
  cellState,
  linesOutsidePeriod,
  removeLinesOutsidePeriod,
  setDayLines,
  setWholeDay,
  setWholePeriod,
  workableDays,
} from './availability.ts'
import type { Draft } from './draft.ts'

const draft: Draft = {
  period: { start: '2026-12-06', end: '2026-12-08' },
  employees: [
    {
      id: 101,
      name: 'Dana',
      availability: [
        { date: '2026-12-06', type: 'available' },
        { date: '2026-12-08', type: 'preferred', time: '07:00-15:00' },
        { date: '2026-12-08', type: 'unavailable', time: '12:00-13:00' },
      ],
    },
    { id: 102, name: 'Avi' },
  ],
  shifts: [],
}
const dates = ['2026-12-06', '2026-12-07', '2026-12-08']

describe('a cell of the availability table', () => {
  it('nothing, one whole-day type, or "hours" for anything else', () => {
    expect(cellState([])).toBe('none')
    expect(cellState([{ date: 'd', type: 'unavailable' }])).toBe('unavailable')
    expect(cellState([{ date: 'd', type: 'available', time: '07:00-15:00' }])).toBe('hours')
    expect(cellState([{ date: 'd', type: 'available', double: true }])).toBe('hours')
    expect(cellState(draft.employees[0].availability!.slice(1))).toBe('hours')
  })
})

describe('changing the availability', () => {
  it('a whole day replaces that date only, and the lines stay in date order', () => {
    const changed = setWholeDay(draft, 101, '2026-12-07', 'preferred')
    expect(changed.employees[0].availability!.map((l) => `${l.date} ${l.type}`)).toEqual([
      '2026-12-06 available',
      '2026-12-07 preferred',
      '2026-12-08 preferred',
      '2026-12-08 unavailable',
    ])
    expect(changed.employees[1]).toBe(draft.employees[1])
  })

  it('a day with hours, set as its lines', () => {
    const lines = [{ date: '2026-12-08', type: 'available' as const, time: '10:00-14:00', double: true }]
    expect(setDayLines(draft, 101, '2026-12-08', lines).employees[0].availability!.slice(1)).toEqual(lines)
  })

  it('an employee with no lines left has no availability field (strict: not even an empty one)', () => {
    const one = setWholeDay(draft, 102, '2026-12-06', 'available')
    expect(setWholeDay(one, 102, '2026-12-06', null).employees[1]).toStrictEqual({ id: 102, name: 'Avi' })
  })

  it('the whole period at once', () => {
    expect(setWholePeriod(draft, 102, dates, 'available').employees[1].availability).toEqual(
      dates.map((date) => ({ date, type: 'available' })),
    )
    expect(setWholePeriod(draft, 101, dates, null).employees[0]).toStrictEqual({ id: 101, name: 'Dana' })
  })

  it('the days an employee may work: available or preferred, whole or in hours', () => {
    expect(workableDays(draft.employees[0], dates)).toBe(2)
    expect(workableDays(draft.employees[1], dates)).toBe(0)
  })

  it('lines outside the period (after it changed): counted, and removed', () => {
    const shorter = { ...draft, period: { start: '2026-12-07', end: '2026-12-08' } }
    expect(linesOutsidePeriod(shorter)).toBe(1)
    expect(removeLinesOutsidePeriod(shorter).employees[0].availability!.map((l) => l.date)).toEqual([
      '2026-12-08',
      '2026-12-08',
    ])
  })
})
