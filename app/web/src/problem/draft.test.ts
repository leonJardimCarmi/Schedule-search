import { describe, expect, it } from 'vitest'
import { isDraftShaped, newDraft, periodDays } from './draft.ts'
import { readDraft } from './draftStorage.ts'

describe('a new problem', () => {
  it('is for next month, its first day to its last', () => {
    expect(newDraft(new Date(2026, 11, 3)).period).toEqual({ start: '2027-01-01', end: '2027-01-31' })
    expect(newDraft(new Date(2027, 0, 31)).period).toEqual({ start: '2027-02-01', end: '2027-02-28' })
    expect(newDraft(new Date(2028, 0, 15)).period).toEqual({ start: '2028-02-01', end: '2028-02-29' }) // leap year
  })

  it('has no employees and no shifts yet', () => {
    expect(newDraft(new Date(2026, 11, 3))).toMatchObject({ employees: [], shifts: [] })
  })
})

describe('the days of a period', () => {
  it('counts both ends, and is 0 when the end is before the start', () => {
    expect(periodDays({ start: '2026-12-01', end: '2026-12-31' })).toBe(31)
    expect(periodDays({ start: '2026-12-01', end: '2026-12-01' })).toBe(1)
    expect(periodDays({ start: '2026-12-02', end: '2026-12-01' })).toBe(0)
    expect(periodDays({ start: '', end: '2026-12-01' })).toBe(0)
  })

  it('across the change to summer time', () => {
    expect(periodDays({ start: '2027-03-01', end: '2027-03-31' })).toBe(31)
  })
})

describe('the problem kept in the browser before accounts (moved to the account in 6.4c)', () => {
  const draft = newDraft(new Date(2026, 11, 3))
  const keep = (stored: object) => window.localStorage.setItem('schedule-search:draft', JSON.stringify(stored))

  it('is read back as it was kept', () => {
    keep({ draft, fileName: 'cafe_december.json' })
    expect(readDraft()).toEqual({ draft, fileName: 'cafe_december.json' })
  })

  it('what cannot be trusted is ignored: not JSON, or not the shape of a problem', () => {
    window.localStorage.setItem('schedule-search:draft', '{ broken')
    expect(readDraft()).toBeNull()
    window.localStorage.setItem('schedule-search:draft', JSON.stringify({ draft: { period: {} }, fileName: null }))
    expect(readDraft()).toBeNull()
    expect(isDraftShaped({ period: { start: 'a', end: 'b' }, employees: [], shifts: {} })).toBe(false)
  })

  it('a problem in the middle of editing is kept, though it does not pass the schema yet', () => {
    const editing = { ...draft, employees: [{ id: 1, name: '' }] }
    keep({ draft: editing, fileName: null })
    expect(readDraft()?.draft).toEqual(editing)
  })

  it('storage that throws: nothing breaks', () => {
    const { localStorage } = window
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('storage is turned off')
      },
    })
    try {
      expect(readDraft()).toBeNull()
    } finally {
      Object.defineProperty(window, 'localStorage', { configurable: true, value: localStorage })
    }
  })
})
