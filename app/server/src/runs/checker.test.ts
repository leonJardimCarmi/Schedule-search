import { describe, expect, it } from 'vitest'
import { fakeEngine } from '../engine/test/fakeEngine.ts'
import { createChecker } from './checker.ts'

const request = { problem: {}, schedule: { assignments: {} } }

describe('the checks of a hand-made schedule', () => {
  it('a check that does not end in time is ended, and says so', async () => {
    const checker = createChecker(fakeEngine('hang'), { timeoutMs: 200 })
    expect(await checker.check(request)).toMatchObject({ kind: 'failed', failure: { reason: 'timeout' } })
  })

  it('more at once than the limit: busy, and free again once one ends', async () => {
    const checker = createChecker(fakeEngine('hang'), { maxAtOnce: 1, timeoutMs: 300 })
    const first = checker.check(request)
    expect(await checker.check(request)).toEqual({ kind: 'busy' })
    await first
    expect(await checker.check(request)).toMatchObject({ kind: 'failed' }) // ran: it was not busy
  })
})
