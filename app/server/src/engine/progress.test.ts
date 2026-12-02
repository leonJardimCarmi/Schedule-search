import { describe, expect, it } from 'vitest'
import { parseProgressLine } from './progress.ts'

describe('a line of the engine stderr', () => {
  it('a progress event', () => {
    expect(parseProgressLine('{"event":"tick","nodes":51200,"ms":1000.3,"best":{"medium":4,"soft":585}}')).toEqual({
      event: 'tick',
      nodes: 51200,
      ms: 1000.3,
      best: { medium: 4, soft: 585 },
    })
  })

  it('plain text is not an event', () => {
    expect(parseProgressLine('warning: 4 shift(s) cannot be fully staffed, see the list at the end')).toBeNull()
  })

  it('a line that starts with { but is not JSON, or not an object with an event', () => {
    expect(parseProgressLine('{not json')).toBeNull()
    expect(parseProgressLine('{"nodes":5}')).toBeNull()
  })

  it('an event this app does not know yet is skipped', () => {
    expect(parseProgressLine('{"event":"restart","nodes":5}')).toBeNull()
  })
})
