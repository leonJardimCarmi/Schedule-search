// The site's side of the search API (A15; the messages are in
// shared/src/api.ts). The requests themselves are in api/request.ts.
import type {
  CheckRequest,
  ExplainRequest,
  ProgressEvent,
  RunEnd,
  RunOptions,
  RunStarted,
  RunStatus,
  ScheduleSearchResult,
} from '@schedule-search/shared'
import { request } from '../api/request.ts'

export { ApiRequestError } from '../api/request.ts'

export const runApi = {
  start: (problem: unknown, options: RunOptions) => request<RunStarted>('POST', '/api/runs', { problem, options }),
  current: () => request<RunStatus>('GET', '/api/runs/current'),
  stop: () => request<RunStatus>('POST', '/api/runs/current/stop'),
  /** Checked by the server against the contract (A15) */
  result: () => request<ScheduleSearchResult>('GET', '/api/runs/current/result'),
  /** A hand-made schedule, checked with no search (A21): the result has "manual" */
  check: (body: CheckRequest, signal?: AbortSignal) =>
    request<ScheduleSearchResult>('POST', '/api/check', body, signal),
  /** Whether an employee could also work a shift of the hand-made schedule: the result has "explanation" */
  explain: (body: ExplainRequest, signal?: AbortSignal) =>
    request<ScheduleSearchResult>('POST', '/api/explain', body, signal),

  /**
   * Listens to the search's progress (Server-Sent Events): every event from
   * the start, then each new one, then the end. The browser reconnects by
   * itself if the connection drops. Returns a function that stops listening.
   */
  events(onProgress: (event: ProgressEvent) => void, onEnd: (end: RunEnd) => void): () => void {
    const source = new EventSource('/api/runs/current/events')
    source.addEventListener('progress', (message) => onProgress(JSON.parse(message.data)))
    source.addEventListener('end', (message) => {
      source.close() // or the browser would connect again
      onEnd(JSON.parse(message.data))
    })
    return () => source.close()
  },
}
