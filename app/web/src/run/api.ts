// The site's side of the server's API (A15; the messages are in
// shared/src/api.ts). Every request goes to /api on the same address as the
// site: in development Vite passes it on to the server (A13).
import type {
  ApiError,
  CheckRequest,
  ExplainRequest,
  ProgressEvent,
  RunEnd,
  RunOptions,
  RunStarted,
  RunStatus,
  ScheduleSearchResult,
} from '@schedule-search/shared'

/** A request that did not succeed. `body` is null when the server could not be reached. */
export class ApiRequestError extends Error {
  readonly status: number
  readonly body: ApiError | null

  constructor(status: number, body: ApiError | null) {
    super(body?.message ?? `the server could not be reached (${status})`)
    this.status = status
    this.body = body
  }
}

async function request<T>(method: 'GET' | 'POST', path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      method,
      signal,
      ...(body !== undefined && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    })
  } catch (error) {
    if (signal?.aborted) throw error // cancelled on purpose: not "no server"
    throw new ApiRequestError(0, null) // no network, or no server behind the proxy
  }
  const data: unknown = await response.json().catch(() => null)
  if (!response.ok) throw new ApiRequestError(response.status, isApiError(data) ? data : null)
  return data as T
}

function isApiError(data: unknown): data is ApiError {
  return typeof data === 'object' && data !== null && typeof (data as ApiError).error === 'string'
}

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
