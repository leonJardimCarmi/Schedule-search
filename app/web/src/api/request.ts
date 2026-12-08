// A request to the server's /api (A15), from any part of the site. Every
// request goes to the same address as the site: in development Vite passes
// /api on to the server (A13). The session's cookie goes along by itself.
import type { ApiError } from '@schedule-search/shared'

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

/**
 * Said on window when the server answers that no one is signed in: the
 * session ended (30 days unused, or signed out in another tab), so the
 * sign-in page should come back (auth/AuthProvider.tsx).
 */
export const SIGNED_OUT_EVENT = 'schedule-search:signed-out'

export async function request<T>(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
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
  // 204: nothing to read
  const data: unknown = response.status === 204 ? null : await response.json().catch(() => null)
  if (!response.ok) {
    const error = new ApiRequestError(response.status, isApiError(data) ? data : null)
    if (error.body?.error === 'notSignedIn') window.dispatchEvent(new Event(SIGNED_OUT_EVENT))
    throw error
  }
  return data as T
}

function isApiError(data: unknown): data is ApiError {
  return typeof data === 'object' && data !== null && typeof (data as ApiError).error === 'string'
}
