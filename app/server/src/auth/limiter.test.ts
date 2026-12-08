import { describe, expect, it } from 'vitest'
import { createLimiter } from './limiter.ts'

const MINUTE = 60 * 1000

describe('createLimiter', () => {
  it('allows up to the limit, then says how long to wait', () => {
    const limiter = createLimiter({ max: 3, windowMs: 15 * MINUTE })
    for (let i = 0; i < 3; i++) {
      expect(limiter.waitSeconds('dana', i * MINUTE)).toBe(0)
      limiter.count('dana', i * MINUTE)
    }
    // The first failure was at 0, so the next attempt is allowed at 15 minutes
    expect(limiter.waitSeconds('dana', 3 * MINUTE)).toBe(12 * 60)
    expect(limiter.waitSeconds('dana', 15 * MINUTE)).toBe(0)
  })

  it('keeps each key apart', () => {
    const limiter = createLimiter({ max: 1, windowMs: MINUTE })
    limiter.count('dana', 0)
    expect(limiter.waitSeconds('dana', 0)).toBeGreaterThan(0)
    expect(limiter.waitSeconds('avi', 0)).toBe(0)
  })

  it('a success clears the failures', () => {
    const limiter = createLimiter({ max: 1, windowMs: MINUTE })
    limiter.count('dana', 0)
    limiter.clear('dana')
    expect(limiter.waitSeconds('dana', 0)).toBe(0)
  })
})
