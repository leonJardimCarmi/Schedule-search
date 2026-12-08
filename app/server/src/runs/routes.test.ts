import { readFileSync } from 'node:fs'
import type { ApiError, RunStatus } from '@schedule-search/shared'
import type { FastifyInstance } from 'fastify'
import { afterEach, describe, expect, it } from 'vitest'
import { signUp, testApp } from '../auth/test/signUp.ts'
import { fakeEngine, type FakeMode } from '../engine/test/fakeEngine.ts'

const read = (path: string): unknown => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const week = read('../../../../data/example_week.json')
const weekResult = read('../../../../contract/examples/example_week.result.json')

let app: FastifyInstance
/** The Cookie header of the business's owner, signed in (A22) */
let cookie: string
afterEach(() => app?.close())

async function withEngine(mode?: FakeMode) {
  app = testApp(mode && { engine: { found: true, command: fakeEngine(mode), source: 'build' } })
  cookie = await signUp(app)
  return app
}

const start = (body: unknown) =>
  app.inject({ method: 'POST', url: '/api/runs', payload: body as object, headers: { cookie } })
const get = (url: string) => app.inject({ method: 'GET', url, headers: { cookie } })
const stop = () => app.inject({ method: 'POST', url: '/api/runs/current/stop', headers: { cookie } })

/** Waits until the search has ended, the way a page that polls would */
async function untilFinished() {
  await expect.poll(async () => (await get('/api/runs/current')).json<RunStatus>().state).toBe('finished')
}

/** The messages of an SSE stream: { event, id, data } */
function parseSse(text: string) {
  return text
    .split('\n\n')
    .filter((block) => block.trim() !== '')
    .map((block) => {
      const fields = Object.fromEntries(block.split('\n').map((line) => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 2)]))
      return { event: fields.event, id: fields.id, data: JSON.parse(fields.data) }
    })
}

describe('starting a search', () => {
  it('runs the engine, and the result is there once it ends', async () => {
    await withEngine('quick')
    const started = await start({ problem: week })
    expect(started.statusCode).toBe(201)
    const { id } = started.json<{ id: string }>()

    await untilFinished()
    const status = (await get('/api/runs/current')).json<RunStatus>()
    expect(status).toMatchObject({ id, state: 'finished', stopRequested: false, outcome: 'result' })
    expect(status.latest).toMatchObject({ event: 'done' })

    const result = await get('/api/runs/current/result')
    expect(result.statusCode).toBe(200)
    expect(result.json()).toEqual(weekResult)
  })

  it('the time limit reaches the engine as --time-limit, and nothing else does', async () => {
    await withEngine('echo')
    await start({ problem: week, options: { timeLimit: 30 } })
    await untilFinished()
    // The echo is not a result, so it fails, and what the engine said is in the failure
    const failure = (await get('/api/runs/current/result')).json<ApiError>().failure
    expect(failure?.messages).toEqual([
      'args ["problem.json","--json","-","--progress","--stop-on-stdin","--time-limit","30"]',
    ])
  })

  it('a problem that does not match problem.schema.json: 400, with the places', async () => {
    await withEngine('quick')
    const response = await start({ problem: read('../../../../data/bad_example.json') })
    expect(response.statusCode).toBe(400)
    const body = response.json<ApiError>()
    expect(body.error).toBe('invalidProblem')
    expect(body.errors).toContainEqual({ path: '/employees/2', message: "must have required property 'id'" })
    expect((await get('/api/runs/current')).statusCode).toBe(404) // nothing was started
  })

  it.each([
    ['no problem', {}],
    ['an option the server does not know', { problem: week, options: { maxNodes: 5 } }],
    ['a time limit of 0', { problem: week, options: { timeLimit: 0 } }],
    ['a time limit over an hour', { problem: week, options: { timeLimit: 3601 } }],
    ['a time limit as text', { problem: week, options: { timeLimit: '30' } }],
    ['something else next to the problem', { problem: week, engineArgs: ['--trace'] }],
  ])('a request that is wrong (%s): 400', async (_name, body) => {
    await withEngine('quick')
    const response = await start(body)
    expect(response.statusCode).toBe(400)
    expect(response.json<ApiError>().error).toBe('invalidRequest')
  })

  it('a body that is not JSON: 400', async () => {
    await withEngine('quick')
    const response = await app.inject({
      method: 'POST',
      url: '/api/runs',
      headers: { 'content-type': 'application/json', cookie },
      payload: '{ "problem": ',
    })
    expect(response.statusCode).toBe(400)
    expect(response.json<ApiError>().error).toBe('invalidRequest')
  })

  it('one search at a time: a second one while the first runs gets 409', async () => {
    await withEngine('untilStop')
    expect((await start({ problem: week })).statusCode).toBe(201)
    const second = await start({ problem: week })
    expect(second.statusCode).toBe(409)
    expect(second.json<ApiError>().error).toBe('runInProgress')

    await stop()
    await untilFinished()
    expect((await start({ problem: week })).statusCode).toBe(201) // free again
    await stop()
  })

  it('without an engine: 503', async () => {
    await withEngine()
    const response = await start({ problem: week })
    expect(response.statusCode).toBe(503)
    expect(response.json<ApiError>().error).toBe('noEngine')
  })
})

describe('before any search', () => {
  it.each(['/api/runs/current', '/api/runs/current/result', '/api/runs/current/events'])('GET %s: 404', async (url) => {
    await withEngine('quick')
    const response = await get(url)
    expect(response.statusCode).toBe(404)
    expect(response.json<ApiError>().error).toBe('noRun')
  })

  it('stop: 404', async () => {
    await withEngine('quick')
    expect((await stop()).statusCode).toBe(404)
  })
})

describe('stopping, and the result while it runs', () => {
  it('the result before the end: 409; stop: 202, and then the best schedule so far', async () => {
    await withEngine('untilStop')
    await start({ problem: week })
    const early = await get('/api/runs/current/result')
    expect(early.statusCode).toBe(409)
    expect(early.json<ApiError>().error).toBe('stillRunning')

    const stopped = await stop()
    expect(stopped.statusCode).toBe(202)
    expect(stopped.json<RunStatus>()).toMatchObject({ state: 'running', stopRequested: true })

    await untilFinished()
    const result = await get('/api/runs/current/result')
    expect(result.statusCode).toBe(200)
    expect(result.json()).toMatchObject({ run: { stopped: 'request' } })
  })

  it('stop after the end: 409', async () => {
    await withEngine('quick')
    await start({ problem: week })
    await untilFinished()
    const response = await stop()
    expect(response.statusCode).toBe(409)
    expect(response.json<ApiError>().error).toBe('notRunning')
  })
})

describe('an engine that gives no result', () => {
  it('not JSON: 502, with its exit code and what it wrote on stderr', async () => {
    await withEngine('crash')
    await start({ problem: week })
    await untilFinished()
    const response = await get('/api/runs/current/result')
    expect(response.statusCode).toBe(502)
    expect(response.json<ApiError>()).toMatchObject({
      error: 'engineFailed',
      failure: { reason: 'notJson', exitCode: 5, messages: ['fatal: something went wrong'] },
    })
  })

  it('JSON that is not a result of the contract: 502, and why (A8)', async () => {
    await withEngine('echo')
    await start({ problem: week })
    await untilFinished()
    expect((await get('/api/runs/current/result')).json<ApiError>().failure).toMatchObject({
      reason: 'invalidResult',
      problem: { kind: 'notAResult' },
    })
  })
})

describe('the progress events (SSE)', () => {
  it('after the end: every event, numbered, then "end"', async () => {
    await withEngine('quick')
    await start({ problem: week })
    await untilFinished()
    const response = await get('/api/runs/current/events')
    expect(response.headers['content-type']).toBe('text/event-stream; charset=utf-8')
    expect(parseSse(response.body)).toEqual([
      { event: 'progress', id: '0', data: expect.objectContaining({ event: 'start' }) },
      { event: 'progress', id: '1', data: expect.objectContaining({ event: 'improved' }) },
      { event: 'progress', id: '2', data: expect.objectContaining({ event: 'done' }) },
      { event: 'end', id: undefined, data: { outcome: 'result' } },
    ])
  })

  it('a browser that reconnects gets only what it missed (Last-Event-ID)', async () => {
    await withEngine('quick')
    await start({ problem: week })
    await untilFinished()
    const headers = { 'last-event-id': '1', cookie }
    const response = await app.inject({ method: 'GET', url: '/api/runs/current/events', headers })
    expect(parseSse(response.body).map((m) => m.id ?? m.event)).toEqual(['2', 'end'])
  })

  it('live, over the network: events while it runs, stop, then "end"', async () => {
    await withEngine('untilStop')
    const address = await app.listen({ host: '127.0.0.1', port: 0 })
    await start({ problem: week })

    const response = await fetch(`${address}/api/runs/current/events`, { headers: { cookie } })
    const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader()
    let text = ''
    // Read until a few ticks have come, while the search still runs
    while ((text.match(/"event":"tick"/g) ?? []).length < 3) text += (await reader.read()).value ?? ''
    expect((await get('/api/runs/current')).json<RunStatus>().state).toBe('running')

    await stop()
    for (let part = await reader.read(); !part.done; part = await reader.read()) text += part.value
    const messages = parseSse(text)
    expect(messages.at(-1)).toEqual({ event: 'end', id: undefined, data: { outcome: 'result' } })
    expect(messages.at(-2)?.data).toMatchObject({ event: 'done', stopped: 'request' })
  })
})

describe('each business sees only its own search (A22)', () => {
  it('another business does not see it, cannot stop it, and waits for the engine', async () => {
    await withEngine('untilStop')
    expect((await start({ problem: week })).statusCode).toBe(201)
    const other = { cookie: await signUp(app, { businessCode: 'bakery', email: 'avi@example.com' }) }

    for (const url of ['/api/runs/current', '/api/runs/current/result', '/api/runs/current/events']) {
      const response = await app.inject({ method: 'GET', url, headers: other })
      expect(response.statusCode, url).toBe(404)
      expect(response.json<ApiError>().error).toBe('noRun')
    }
    expect((await app.inject({ method: 'POST', url: '/api/runs/current/stop', headers: other })).statusCode).toBe(404)
    // One engine for everyone: a second search waits, whoever asks
    const second = await app.inject({ method: 'POST', url: '/api/runs', payload: { problem: week }, headers: other })
    expect(second.json<ApiError>().error).toBe('runInProgress')

    expect((await get('/api/runs/current')).json<RunStatus>().state).toBe('running')
    await stop()
  })
})

describe('shutting the server down', () => {
  it('ends a search that runs and its event streams, so it closes at once', async () => {
    await withEngine('untilStop')
    const address = await app.listen({ host: '127.0.0.1', port: 0 })
    await start({ problem: week })
    const events = await fetch(`${address}/api/runs/current/events`, { headers: { cookie } })

    const begin = Date.now()
    await app.close()
    expect(Date.now() - begin).toBeLessThan(2000)
    // The stream was ended by the server: it says the search failed (killed, no result)
    expect(parseSse(await events.text()).at(-1)).toEqual({ event: 'end', id: undefined, data: { outcome: 'failed' } })
  })
})
