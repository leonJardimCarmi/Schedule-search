import { describe, expect, it } from 'vitest'
import { formatDate, formatDayMonth, formatHours } from './format.ts'

describe('formatDate', () => {
  it('writes a contract date the Israeli way', () => {
    expect(formatDate('2026-12-02')).toBe('2.12.2026')
  })

  it('does not move the day, whatever the time zone', () => {
    expect(formatDate('2026-01-01')).toBe('1.1.2026')
    expect(formatDate('2026-12-31')).toBe('31.12.2026')
  })
})

describe('formatDayMonth', () => {
  it('the day and month, without leading zeros', () => {
    expect(formatDayMonth('2026-12-06')).toBe('6.12')
    expect(formatDayMonth('2026-11-29')).toBe('29.11')
  })
})

describe('formatHours', () => {
  it('whole hours as a number', () => {
    expect(formatHours(6240)).toBe('104')
    expect(formatHours(0)).toBe('0')
  })

  it('keeps the minutes, which the console drops', () => {
    expect(formatHours(5670)).toBe('94:30')
    expect(formatHours(65)).toBe('1:05')
  })
})
