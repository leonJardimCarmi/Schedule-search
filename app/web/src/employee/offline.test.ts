import type { Me, MyShifts } from '@schedule-search/shared'
import { beforeEach, describe, expect, it } from 'vitest'
import { TEST_ME } from '../test/render.tsx'
import { forgetOffline, keepForOffline, offlineShifts } from './offline.ts'

const employee: Me = { ...TEST_ME, role: 'employee' }
const shifts: MyShifts = { schedule: null, inProblem: false, shifts: [], summary: null }

describe('the shifts kept for a time with no connection', () => {
  beforeEach(() => localStorage.clear())

  it('kept, with who and when, and read back', () => {
    keepForOffline(employee, shifts, new Date('2026-12-14T10:00:00Z'))
    expect(offlineShifts()).toEqual({ me: employee, shifts, savedAt: '2026-12-14T10:00:00.000Z' })
  })

  it('out of "schedule-search:", which the move to the account clears (6.4c)', () => {
    keepForOffline(employee, shifts)
    expect(Object.keys(localStorage).some((key) => key.startsWith('schedule-search:'))).toBe(false)
  })

  it('forgotten', () => {
    keepForOffline(employee, shifts)
    forgetOffline()
    expect(offlineShifts()).toBeNull()
  })

  it("a manager's, or something broken, is as if none", () => {
    keepForOffline(TEST_ME, shifts)
    expect(offlineShifts()).toBeNull()
    localStorage.setItem('schedule-search-offline:my-shifts', '{not json')
    expect(offlineShifts()).toBeNull()
  })
})
