// The search as the run page sees it: asks the server what runs when the
// page opens, starts and stops searches, and follows the progress events.
// The server keeps everything (A15), so leaving the page and coming back,
// or a refresh, finds the search where it is.
import type { ProgressEvent, ScheduleSearchResult } from '@schedule-search/shared'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiRequestError, runApi } from './api.ts'

export type RunPhase =
  | 'checking' // asking the server whether a search runs
  | 'idle' // none runs: the form
  | 'starting'
  | 'running'
  | 'finished'

export type RunOutcome =
  /** opened: the result was opened in the app (A10), because this page saw the search end */
  | { kind: 'result'; result: ScheduleSearchResult; opened: boolean }
  | { kind: 'failed'; error: ApiRequestError }

export interface RunState {
  phase: RunPhase
  events: ProgressEvent[]
  stopRequested: boolean
  outcome: RunOutcome | null
  /** The last request that failed (start or stop), shown above the form */
  error: ApiRequestError | null
}

const initial: RunState = { phase: 'checking', events: [], stopRequested: false, outcome: null, error: null }

/** A result with no schedule (input errors, none possible) is shown here, and not opened */
export const canOpen = (result: ScheduleSearchResult) => result.schedules.length > 0

export function useRun(openResult: (result: ScheduleSearchResult) => void) {
  const [state, setState] = useState<RunState>(initial)
  const update = (changes: Partial<RunState>) => setState((current) => ({ ...current, ...changes }))

  // The latest openResult, without making the callbacks below change with it
  const openResultRef = useRef(openResult)
  useEffect(() => {
    openResultRef.current = openResult
  })
  const stopListening = useRef<(() => void) | null>(null)
  const alive = useRef(true)

  /** Gets the outcome of a search that ended. `watched`: this page saw it end, so its result is opened. */
  const finish = useCallback(async (watched: boolean) => {
    let outcome: RunOutcome
    try {
      const result = await runApi.result()
      const opened = watched && canOpen(result)
      if (opened) openResultRef.current(result)
      outcome = { kind: 'result', result, opened }
    } catch (error) {
      outcome = { kind: 'failed', error: toApiError(error) }
    }
    if (alive.current) update({ phase: 'finished', outcome })
  }, [])

  /** Follows the search that runs: its events from the first one, then its end */
  const follow = useCallback(
    (stopRequested: boolean) => {
      stopListening.current?.()
      update({ phase: 'running', events: [], stopRequested, outcome: null, error: null })
      stopListening.current = runApi.events(
        (event) => setState((current) => ({ ...current, events: [...current.events, event] })),
        () => void finish(true),
      )
    },
    [finish],
  )

  useEffect(() => {
    alive.current = true
    runApi.current().then(
      (status) => {
        if (!alive.current) return
        if (status.state === 'running') follow(status.stopRequested)
        else void finish(false) // ended before this page opened: shown, but not opened by itself
      },
      (error) => {
        // 404: no search yet. Anything else (no server) is said above the form.
        const apiError = toApiError(error)
        if (alive.current) update({ phase: 'idle', error: apiError.status === 404 ? null : apiError })
      },
    )
    return () => {
      alive.current = false
      stopListening.current?.()
    }
  }, [follow, finish])

  async function start(problem: unknown, timeLimit: number) {
    update({ phase: 'starting', error: null })
    try {
      await runApi.start(problem, { timeLimit })
      follow(false)
    } catch (error) {
      update({ phase: 'idle', error: toApiError(error) })
    }
  }

  async function stop() {
    update({ stopRequested: true })
    try {
      await runApi.stop()
    } catch (error) {
      const apiError = toApiError(error)
      // 409: it had already ended, and "end" is on its way: nothing to say
      if (apiError.status !== 409) update({ error: apiError })
    }
  }

  /** Opens the result of a search that ended before this page opened */
  function openOutcome() {
    const { outcome } = state
    if (outcome?.kind !== 'result' || !canOpen(outcome.result)) return
    openResultRef.current(outcome.result)
    update({ outcome: { ...outcome, opened: true } })
  }

  /** Back to the form, for another search (the server keeps the last one) */
  function again() {
    update({ phase: 'idle', events: [], outcome: null, error: null, stopRequested: false })
  }

  return { state, start, stop, again, openOutcome }
}

function toApiError(error: unknown): ApiRequestError {
  return error instanceof ApiRequestError ? error : new ApiRequestError(0, null)
}
