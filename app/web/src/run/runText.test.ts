import { describe, expect, it } from 'vitest'
import { ApiRequestError } from './api.ts'
import { apiErrorText, bestSoFar, doneText, formatNodes, formatSeconds } from './runText.ts'

describe('the words of the run page', () => {
  it('the best score so far: a schedule that entered the list in place 1 is not the best', () => {
    expect(
      bestSoFar([
        { event: 'improved', nodes: 5, ms: 1, score: { medium: 0, soft: 33 }, place: 0 },
        { event: 'improved', nodes: 9, ms: 1, score: { medium: 0, soft: 36 }, place: 1 },
      ]),
    ).toEqual({ medium: 0, soft: 33 })
  })

  it('the best score so far: none before a schedule is found', () => {
    expect(bestSoFar([{ event: 'tick', nodes: 1024, ms: 1000 }])).toBeNull()
  })

  it('how it ended', () => {
    const done = { event: 'done', status: 'found', nodes: 1, ms: 1 } as const
    expect(doneText({ ...done, complete: true })).toBe('נבדקו כל האפשרויות: אין סידור טוב יותר')
    expect(doneText({ ...done, complete: false, stopped: 'time' })).toBe('נעצר במגבלת הזמן: ייתכן שיש סידור טוב יותר')
  })

  it('numbers', () => {
    expect(formatNodes(1234567)).toBe('1,234,567')
    expect(formatSeconds(2501.5)).toBe('2.5')
  })

  it('a server that is not there, and one that is busy', () => {
    expect(apiErrorText(new ApiRequestError(0, null))).toMatch(/אין חיבור לשרת/)
    expect(apiErrorText(new ApiRequestError(409, { error: 'runInProgress', message: '' }))).toBe(
      'חיפוש אחר כבר רץ. אפשר לעצור אותו, או לחכות שייגמר.',
    )
  })
})
