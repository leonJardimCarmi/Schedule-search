import { describe, expect, it } from 'vitest'
import {
  assignmentsText,
  dayName,
  formatDate,
  formatDayMonth,
  formatHours,
  inText,
  scoreText,
  shiftsText,
  versusBest,
} from './format.ts'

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

describe('scores', () => {
  it('a score in words, medium first', () => {
    expect(scoreText({ medium: 4, soft: 585 })).toBe('בינוני 4 · רך 585')
  })

  it('the soft difference when the medium parts are equal', () => {
    expect(versusBest({ medium: 4, soft: 597 }, { medium: 4, soft: 585 })).toBe('+12')
    expect(versusBest({ medium: 4, soft: 585 }, { medium: 4, soft: 585 })).toBe('+0')
  })

  it('the medium difference when it decides', () => {
    expect(versusBest({ medium: 5, soft: 500 }, { medium: 4, soft: 585 })).toBe('בינוני +1')
  })
})

describe('assignmentsText', () => {
  it('one, in Hebrew order', () => {
    expect(assignmentsText(1)).toBe('שיבוץ אחד')
  })

  it('more than one', () => {
    expect(assignmentsText(3)).toBe('3 שיבוצים')
  })
})

describe('dayName', () => {
  it('the day of the week of a contract date', () => {
    expect(dayName('2026-12-06')).toBe('ראשון')
    expect(dayName('2026-12-12')).toBe('שבת')
  })
})

describe('Hebrew counts', () => {
  it('"in", with a maqaf only before a number', () => {
    expect(inText(assignmentsText(3))).toBe('ב־3 שיבוצים')
    expect(inText(assignmentsText(1))).toBe('בשיבוץ אחד')
    expect(inText(shiftsText(1))).toBe('במשמרת אחת')
    expect(inText(shiftsText(4))).toBe('ב־4 משמרות')
  })
})
