// The hand-made schedule, kept in the browser next to the problem (A21), as
// draftStorage.ts keeps the problem: in try/catch, and only what has the
// right shape is trusted.
import type { HandMade } from './handMade.ts'

const KEY = 'schedule-search:hand-made'

export function readHandMade(): HandMade | null {
  try {
    const text = window.localStorage.getItem(KEY)
    if (text === null) return null
    const value: unknown = JSON.parse(text)
    return isHandMade(value) ? value : null
  } catch {
    return null
  }
}

export function isHandMade(value: unknown): value is HandMade {
  if (typeof value !== 'object' || value === null) return false
  const { assignments, from, fileName } = value as Partial<HandMade>
  return (
    typeof assignments === 'object' &&
    assignments !== null &&
    Object.values(assignments).every((staff) => Array.isArray(staff) && staff.every((e) => Number.isInteger(e))) &&
    (from === null || (typeof from?.name === 'string' && typeof from.rank === 'number')) &&
    (fileName === null || typeof fileName === 'string')
  )
}
