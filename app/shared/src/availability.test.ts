import { describe, expect, it } from 'vitest'
import type { RoundShift } from './api.ts'
import { answersToLines } from './availability.ts'

const shifts: RoundShift[] = [
  { id: '0103-M', date: '2027-01-03', time: '07:00-15:00', name: 'פתיחה' },
  { id: '0103-E', date: '2027-01-03', time: '15:00-23:00' },
  { id: '0104-N', date: '2027-01-04', time: '23:00-07:00' },
  { id: '0105-D', date: '2027-01-05', time: '13:00-13:00' },
]

describe('answersToLines', () => {
  it("a line with the shift's own hours for each shift they can work, in date order", () => {
    const lines = answersToLines(shifts, {
      answers: [
        { shift: '0105-D', type: 'available' },
        { shift: '0104-N', type: 'available' },
        { shift: '0103-M', type: 'preferred' },
      ],
      days: [],
    })
    expect(lines).toEqual([
      { date: '2027-01-03', time: '07:00-15:00', type: 'preferred' },
      { date: '2027-01-04', time: '23:00-07:00', type: 'available' },
      { date: '2027-01-05', time: '13:00-13:00', type: 'available' },
    ])
  })

  it('a shift with no answer has no line', () => {
    const lines = answersToLines(shifts, { answers: [{ shift: '0103-E', type: 'available' }], days: [] })
    expect(lines).toEqual([{ date: '2027-01-03', time: '15:00-23:00', type: 'available' }])
  })

  it('the hours of a day are available lines, after the shifts of that day', () => {
    const lines = answersToLines(shifts, {
      answers: [
        { shift: '0104-N', type: 'available' },
        { shift: '0103-M', type: 'available' },
      ],
      days: [{ date: '2027-01-03', hours: ['12:00-15:30', '17:30-00:00'] }],
    })
    expect(lines).toEqual([
      { date: '2027-01-03', time: '07:00-15:00', type: 'available' },
      { date: '2027-01-03', time: '12:00-15:30', type: 'available' },
      { date: '2027-01-03', time: '17:30-00:00', type: 'available' },
      { date: '2027-01-04', time: '23:00-07:00', type: 'available' },
    ])
  })

  it('"a double is fine" on a day goes on every line of that day only, hours too', () => {
    const lines = answersToLines(shifts, {
      answers: [
        { shift: '0103-M', type: 'available' },
        { shift: '0104-N', type: 'available' },
      ],
      days: [{ date: '2027-01-03', double: true, hours: ['16:00-20:00'] }],
    })
    expect(lines.map((line) => line.double)).toEqual([true, true, undefined])
    expect(lines[2]).not.toHaveProperty('double')
  })

  it('an answer for a shift that is no longer in the round is skipped', () => {
    expect(answersToLines(shifts, { answers: [{ shift: '0110-M', type: 'available' }], days: [] })).toEqual([])
  })
})
