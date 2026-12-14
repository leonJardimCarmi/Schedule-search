import type { RoundShift, Submission } from '@schedule-search/shared'
import { describe, expect, it } from 'vitest'
import type { Draft } from '../problem/draft.ts'
import { emptyTemplate } from '../problem/template.ts'
import { putIntoProblem, roundShiftsOf, submissionSummary } from './managerRounds.ts'

/** Sunday 3.1 to Tuesday 5.1 */
const period = { start: '2027-01-03', end: '2027-01-05' }

describe('roundShiftsOf', () => {
  it("the period's shifts in the problem's order, with the template's name of their code on their weekday", () => {
    const template = emptyTemplate()
    template.days[0] = [{ code: 'M', name: 'פתיחה', time: '12:00-17:00', min: 1, wanted: 1 }]
    template.days[1] = [{ code: 'M', name: 'בוקר', time: '07:00-15:00', min: 1, wanted: 1 }]
    const draft: Draft = {
      period,
      employees: [],
      shifts: [
        { id: '0104-M', date: '2027-01-04', time: '07:00-15:00', min: 1, wanted: 1, role: 'cashier' },
        { id: '0103-M', date: '2027-01-03', time: '12:00-17:00', min: 1, wanted: 1 },
        // Added by hand, a code the template has not, and one outside the period
        { id: '0103-X1', date: '2027-01-03', time: '18:00-22:00', min: 1, wanted: 1 },
        { id: '0105-N', date: '2027-01-05', time: '23:00-07:00', min: 1, wanted: 1 },
        { id: '0106-M', date: '2027-01-06', time: '12:00-17:00', min: 1, wanted: 1 },
      ],
    }
    expect(roundShiftsOf(draft, template)).toEqual([
      { id: '0104-M', date: '2027-01-04', time: '07:00-15:00', name: 'בוקר', role: 'cashier' },
      { id: '0103-M', date: '2027-01-03', time: '12:00-17:00', name: 'פתיחה' },
      { id: '0103-X1', date: '2027-01-03', time: '18:00-22:00' },
      { id: '0105-N', date: '2027-01-05', time: '23:00-07:00' },
    ])
  })

  it('a shift whose id is not its date and code (from a file) has no name', () => {
    const template = emptyTemplate()
    template.days[0] = [{ code: 'M', name: 'פתיחה', time: '12:00-17:00', min: 1, wanted: 1 }]
    const draft: Draft = {
      period,
      employees: [],
      shifts: [{ id: 'SUN-M', date: '2027-01-03', time: '12:00-17:00', min: 1, wanted: 1 }],
    }
    expect(roundShiftsOf(draft, template)).toEqual([{ id: 'SUN-M', date: '2027-01-03', time: '12:00-17:00' }])
  })
})

describe('putIntoProblem', () => {
  const shifts: RoundShift[] = [
    { id: '0103-M', date: '2027-01-03', time: '12:00-17:00' },
    { id: '0104-M', date: '2027-01-04', time: '12:00-17:00' },
  ]
  const sent = (employeeId: number, rest: Partial<Submission> = {}): Submission => ({
    employeeId,
    answers: [{ shift: '0104-M', type: 'preferred' }],
    days: [],
    note: null,
    submittedAt: '2026-12-14T10:00:00Z',
    ...rest,
  })
  const draft: Draft = {
    period,
    shifts: [],
    employees: [
      {
        id: 101,
        name: 'Yossi',
        availability: [
          { date: '2027-01-01', type: 'available' },
          { date: '2027-01-03', type: 'unavailable' },
          { date: '2027-01-07', type: 'available' },
        ],
      },
      { id: 102, name: 'Avi', availability: [{ date: '2027-01-03', type: 'available' }] },
      { id: 103, name: 'Rina' },
    ],
  }

  it('who sent gets what they sent in the period, their other dates stay; who did not, stays', () => {
    const { draft: after, put } = putIntoProblem(draft, { period, shifts }, [
      sent(101, { days: [{ date: '2027-01-05', hours: ['08:00-12:00'] }] }),
    ])
    expect(put).toEqual([101])
    expect(after.employees[0].availability).toEqual([
      { date: '2027-01-01', type: 'available' },
      { date: '2027-01-04', time: '12:00-17:00', type: 'preferred' },
      { date: '2027-01-05', time: '08:00-12:00', type: 'available' },
      { date: '2027-01-07', type: 'available' },
    ])
    expect(after.employees[1]).toBe(draft.employees[1])
    expect(after.employees[2]).toBe(draft.employees[2])
  })

  it('a submission with nothing leaves no lines in the period, and no field when there are none', () => {
    const { draft: after } = putIntoProblem(draft, { period, shifts }, [sent(102, { answers: [] })])
    expect(after.employees[1]).toEqual({ id: 102, name: 'Avi' })
  })

  it('a submission of an employee who is not in the problem is not put anywhere', () => {
    const { draft: after, put } = putIntoProblem(draft, { period, shifts }, [sent(104)])
    expect(put).toEqual([])
    expect(after.employees).toEqual(draft.employees)
  })
})

describe('submissionSummary', () => {
  it('counts the answers, and the days with a double and with hours', () => {
    expect(
      submissionSummary({
        answers: [
          { shift: 'a', type: 'available' },
          { shift: 'b', type: 'available' },
          { shift: 'c', type: 'preferred' },
        ],
        days: [
          { date: '2027-01-03', double: true, hours: ['08:00-12:00'] },
          { date: '2027-01-04', hours: ['08:00-12:00'] },
        ],
      }),
    ).toBe('✓ 2 · ★ 1 · כפולה ביום אחד · שעות ב־2 ימים')
    expect(submissionSummary({ answers: [], days: [] })).toBe('✓ 0 · ★ 0')
  })
})
