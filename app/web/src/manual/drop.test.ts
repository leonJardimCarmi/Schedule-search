import { describe, expect, it } from 'vitest'
import { applyDrop } from './drop.ts'
import type { HandMade } from './handMade.ts'

const handMade: HandMade = { assignments: { 'SUN-M': [104, 101], 'SUN-E': [102] }, from: null, fileName: null }

describe('what a drag does', () => {
  it('from the list to a shift: in', () => {
    expect(
      applyDrop(handMade, { from: 'list', employee: 103 }, { to: 'shift', shift: 'SUN-E' }).assignments['SUN-E'],
    ).toEqual([102, 103])
  })

  it('from a shift to another: moved, one change', () => {
    const moved = applyDrop(handMade, { from: 'shift', shift: 'SUN-M', employee: 104 }, { to: 'shift', shift: 'SUN-E' })
    expect(moved.assignments).toEqual({ 'SUN-M': [101], 'SUN-E': [102, 104] })
  })

  it('from a shift to "remove": out; from the list to "remove", or dropped outside: nothing', () => {
    expect(
      applyDrop(handMade, { from: 'shift', shift: 'SUN-M', employee: 104 }, { to: 'remove' }).assignments['SUN-M'],
    ).toEqual([101])
    expect(applyDrop(handMade, { from: 'list', employee: 104 }, { to: 'remove' })).toBe(handMade)
    expect(applyDrop(handMade, { from: 'shift', shift: 'SUN-M', employee: 104 }, null)).toBe(handMade)
  })

  it('to a shift where the person already is: nothing', () => {
    expect(applyDrop(handMade, { from: 'list', employee: 104 }, { to: 'shift', shift: 'SUN-M' })).toBe(handMade)
  })
})
