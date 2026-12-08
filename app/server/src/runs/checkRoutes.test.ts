import { readFileSync } from 'node:fs'
import type { ApiError } from '@schedule-search/shared'
import type { FastifyInstance } from 'fastify'
import { afterEach, describe, expect, it } from 'vitest'
import type { AppOptions } from '../app.ts'
import { signUp, testApp } from '../auth/test/signUp.ts'
import { fakeEngine, type FakeMode } from '../engine/test/fakeEngine.ts'
import { realEngine } from '../engine/test/realEngine.ts'

const read = (path: string): unknown => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const week = read('../../../../data/example_week.json')
const weekResult = read('../../../../contract/examples/example_week.result.json')
// The engine's best week, with Avi (102) also in Monday's morning: he would rest only 8 hours
const mine = {
  assignments: {
    'SUN-M': [104, 101], 'SUN-E': [102], 'SUN-N': [103], 'MON-M': [101, 102],
    'MON-E': [104], 'MON-N': [103], 'TUE-M': [102], 'TUE-E': [102],
  },
}

let app: FastifyInstance
let cookie: string
afterEach(() => app?.close())
async function signedIn(options: AppOptions) {
  app = testApp(options)
  cookie = await signUp(app)
}
const withEngine = (mode: FakeMode) => signedIn({ engine: { found: true, command: fakeEngine(mode), source: 'build' } })
const post = (url: string, payload: object) => app.inject({ method: 'POST', url, payload, headers: { cookie } })

describe('checking a hand-made schedule', () => {
  it('answers with the result the engine wrote, checked', async () => {
    await withEngine('checked')
    const response = await post('/api/check', { problem: week, schedule: mine })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual(weekResult)
  })

  it('the engine gets --check, and for an explanation --explain with the employee and the shift', async () => {
    await withEngine('echo')
    const response = await post('/api/explain', { problem: week, schedule: mine, employee: 102, shift: 'MON-E' })
    // The echo is not a result: a 502, and what it said is in the failure
    expect(response.statusCode).toBe(502)
    expect(response.json<ApiError>().failure?.messages).toEqual([
      'args ["problem.json","--json","-","--check","schedule.json","--explain","102","MON-E"]',
    ])
  })

  it('a schedule that does not match the contract: 400, with the places', async () => {
    await withEngine('checked')
    const response = await post('/api/check', { problem: week, schedule: { assignments: { 'SUN-M': [104, 104] } } })
    expect(response.statusCode).toBe(400)
    expect(response.json<ApiError>()).toMatchObject({ error: 'invalidSchedule', errors: [{ path: '/assignments/SUN-M' }] })
  })

  it('a problem that does not match the contract: 400', async () => {
    await withEngine('checked')
    const response = await post('/api/check', { problem: { period: {} }, schedule: mine })
    expect(response.json<ApiError>().error).toBe('invalidProblem')
  })

  it('an explanation needs an employee and a shift', async () => {
    await withEngine('checked')
    const response = await post('/api/explain', { problem: week, schedule: mine, employee: 102 })
    expect(response.statusCode).toBe(400)
    expect(response.json<ApiError>().error).toBe('invalidRequest')
  })

  it('a check that does not end: 502, timeout', async () => {
    await signedIn({ engine: { found: true, command: fakeEngine('hang'), source: 'build' }, checkTimeoutMs: 200 })
    const response = await post('/api/check', { problem: week, schedule: mine })
    expect(response.statusCode).toBe(502)
    expect(response.json<ApiError>().failure?.reason).toBe('timeout')
  })

  it('a check runs even while a search runs (it is not "the search", A21)', async () => {
    await withEngine('untilStop')
    expect((await post('/api/runs', { problem: week })).statusCode).toBe(201)
    const check = await post('/api/check', { problem: week, schedule: mine })
    expect(check.statusCode).not.toBe(409)
    await post('/api/runs/current/stop', {})
  })

  it('without an engine: 503', async () => {
    await signedIn({})
    expect((await post('/api/check', { problem: week, schedule: mine })).statusCode).toBe(503)
  })
})

const engine = realEngine()

describe.skipIf(!engine.found)('with the real engine', () => {
  it('the check: the violation of the rest rule, at Monday morning', async () => {
    await signedIn({ engine })
    const result = (await post('/api/check', { problem: week, schedule: mine })).json()
    expect(result.run).toMatchObject({ status: 'checked', mode: 'check' })
    expect(result.manual.violations).toContainEqual(
      expect.objectContaining({ shift: 'MON-M', employee: 102, kind: 'rule', rule: 'min-rest' }),
    )
  })

  it('the explanation: Avi cannot also work Monday evening, and why', async () => {
    await signedIn({ engine })
    const result = (await post('/api/explain', { problem: week, schedule: mine, employee: 102, shift: 'MON-E' })).json()
    expect(result.explanation).toMatchObject({ employee: 102, shift: 'MON-E', against: 'manual', canWork: false })
    expect(result.explanation.rules).toContainEqual(expect.objectContaining({ name: 'min-rest' }))
  })
})
