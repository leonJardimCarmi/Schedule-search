// "למה לא?" (5.5, A21): whether an employee could also work a shift of the
// hand-made schedule, and why not. The engine answers (--explain against the
// schedule on the screen); a change to the schedule makes the answer old, so
// it is asked again, and an older question is cancelled.
import type { Explanation } from '@schedule-search/shared'
import { useEffect, useState } from 'react'
import type { Draft } from '../problem/draft.ts'
import { ApiRequestError, runApi } from '../run/api.ts'
import { toScheduleFile, type HandMade } from './handMade.ts'

export interface Question {
  employee: number
  shift: string
}

export type Answer =
  { state: 'asking' } | { state: 'answered'; explanation: Explanation } | { state: 'failed'; error: ApiRequestError }

/** The engine's answer to the question, for the schedule as it is now; null without a question */
export function useExplain(draft: Draft, handMade: HandMade, question: Question | null): Answer | null {
  const [answer, setAnswer] = useState<{ for: Question; schedule: HandMade; answer: Answer } | null>(null)

  useEffect(() => {
    if (!question) return
    const controller = new AbortController()
    const schedule = toScheduleFile(draft, handMade)
    runApi.explain({ problem: draft, schedule, ...question }, controller.signal).then(
      (result) =>
        result.explanation
          ? setAnswer({
              for: question,
              schedule: handMade,
              answer: { state: 'answered', explanation: result.explanation },
            })
          : setAnswer({
              for: question,
              schedule: handMade,
              answer: { state: 'failed', error: new ApiRequestError(502, null) },
            }),
      (error: unknown) => {
        if (controller.signal.aborted) return
        const apiError = error instanceof ApiRequestError ? error : new ApiRequestError(0, null)
        setAnswer({ for: question, schedule: handMade, answer: { state: 'failed', error: apiError } })
      },
    )
    return () => controller.abort()
  }, [draft, handMade, question])

  if (!question) return null
  // Until the answer to this question, for this schedule, arrives: an older one would mislead
  return answer && answer.for === question && answer.schedule === handMade ? answer.answer : { state: 'asking' }
}
