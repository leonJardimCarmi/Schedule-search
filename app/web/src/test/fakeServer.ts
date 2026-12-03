// A stand-in for the server in the site's tests: fetch and EventSource are
// replaced (jsdom has no EventSource, and there is no server), so a test
// says what each address answers and sends the progress events itself.
import type { ProgressEvent, RunEnd } from '@schedule-search/shared'
import { vi } from 'vitest'

type Answer = { status: number; body?: unknown } | 'unreachable'

export interface FakeServer {
  /** What a request answers, by "METHOD /path" */
  answer(request: string, answer: Answer): void
  /** The requests that were sent: "METHOD /path", and the body when there is one */
  requests: { request: string; body?: unknown }[]
  /** Sends a progress event on every open event stream */
  progress(event: ProgressEvent): void
  /** Sends "end", as the server does when the search has ended */
  end(end: RunEnd): void
  /** How many event streams are open */
  openStreams(): number
}

export function fakeServer(): FakeServer {
  const answers = new Map<string, Answer>()
  const requests: FakeServer['requests'] = []
  const streams = new Set<FakeEventSource>()
  let nextId = 0

  class FakeEventSource extends EventTarget {
    readonly url: string
    constructor(url: string) {
      super()
      this.url = url
      streams.add(this)
    }
    close() {
      streams.delete(this)
    }
  }

  vi.stubGlobal('EventSource', FakeEventSource)
  vi.stubGlobal('fetch', async (path: string, init?: RequestInit) => {
    const request = `${init?.method ?? 'GET'} ${path}`
    requests.push(init?.body ? { request, body: JSON.parse(String(init.body)) } : { request })
    const answer = answers.get(request) ?? { status: 404, body: { error: 'notFound', message: 'not in the fake' } }
    if (answer === 'unreachable') throw new TypeError('Failed to fetch')
    return new Response(answer.body === undefined ? null : JSON.stringify(answer.body), {
      status: answer.status,
      headers: { 'content-type': 'application/json' },
    })
  })

  const send = (type: string, data: unknown, id?: number) => {
    for (const stream of [...streams]) {
      stream.dispatchEvent(new MessageEvent(type, { data: JSON.stringify(data), lastEventId: String(id ?? '') }))
    }
  }

  return {
    answer: (request, answer) => answers.set(request, answer),
    requests,
    progress: (event) => send('progress', event, nextId++),
    end: (end) => send('end', end),
    openStreams: () => streams.size,
  }
}
