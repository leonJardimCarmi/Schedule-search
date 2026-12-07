// The check after every change (A21, 5.4): the engine checks the hand-made
// schedule with no search, in milliseconds. A change waits a moment for the
// next one (typing, dragging fast), and a newer check cancels an older one,
// so the answer always belongs to the schedule on the screen.
import type { ScheduleSearchResult } from '@schedule-search/shared'
import { useEffect, useState } from 'react'
import type { Draft } from '../problem/draft.ts'
import { ApiRequestError, runApi } from '../run/api.ts'
import { toScheduleFile, type HandMade } from './handMade.ts'

/** How long a change waits for the next one before it is checked */
export const CHECK_DELAY_MS = 250

export interface HandMadeCheck {
  /** The last answer (kept while the next one is on its way); null before the first */
  result: ScheduleSearchResult | null
  /** A check of the latest change is on its way */
  checking: boolean
  error: ApiRequestError | null
}

export function useHandMadeCheck(draft: Draft, handMade: HandMade | null): HandMadeCheck {
  const [state, setState] = useState<HandMadeCheck>({ result: null, checking: false, error: null })

  useEffect(() => {
    if (!handMade) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      setState((s) => ({ ...s, checking: true }))
      runApi.check({ problem: draft, schedule: toScheduleFile(draft, handMade) }, controller.signal).then(
        (result) => setState({ result, checking: false, error: null }),
        (error: unknown) => {
          if (controller.signal.aborted) return // a newer change took its place
          setState((s) => ({
            ...s,
            checking: false,
            error: error instanceof ApiRequestError ? error : new ApiRequestError(0, null),
          }))
        },
      )
    }, CHECK_DELAY_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [draft, handMade])

  return state
}
