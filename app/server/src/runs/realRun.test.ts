// The whole way, with the real engine when one is built
// (engine/test/realEngine.ts): a request, the engine, and the checked result.
import { readFileSync } from 'node:fs'
import type { RunStatus } from '@schedule-search/shared'
import { describe, expect, it } from 'vitest'
import { signUp, testApp } from '../auth/test/signUp.ts'
import { realEngine } from '../engine/test/realEngine.ts'

const engine = realEngine()

describe.skipIf(!engine.found)('the API with the real engine', () => {
  it('the week example: started, ended, and a result of the contract', async () => {
    const app = testApp({ engine })
    const headers = { cookie: await signUp(app) }
    const problem: unknown = JSON.parse(readFileSync(new URL('../../../../data/example_week.json', import.meta.url), 'utf8'))
    try {
      const started = await app.inject({ method: 'POST', url: '/api/runs', payload: { problem }, headers })
      expect(started.statusCode).toBe(201)
      await expect
        .poll(async () => {
          const status = await app.inject({ method: 'GET', url: '/api/runs/current', headers })
          return status.json<RunStatus>().state
        })
        .toBe('finished')
      const result = await app.inject({ method: 'GET', url: '/api/runs/current/result', headers })
      expect(result.statusCode).toBe(200)
      expect(result.json()).toMatchObject({ run: { status: 'found', complete: true }, schedules: expect.any(Array) })
    } finally {
      await app.close()
    }
  })
})
