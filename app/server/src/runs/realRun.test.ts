// The whole way, with the real engine when one is built (as in
// engine/realEngine.test.ts): a request, the engine, and the checked result.
import { readFileSync } from 'node:fs'
import type { RunStatus } from '@schedule-search/shared'
import { describe, expect, it } from 'vitest'
import { buildApp } from '../app.ts'
import { findEngine } from '../engine/findEngine.ts'
import { repoRoot } from '../paths.ts'

const engine = findEngine({ repoRoot })

describe.skipIf(!engine.found)('the API with the real engine', () => {
  it('the week example: started, ended, and a result of the contract', async () => {
    const app = buildApp({ engine })
    const problem: unknown = JSON.parse(readFileSync(new URL('../../../../data/example_week.json', import.meta.url), 'utf8'))
    try {
      expect((await app.inject({ method: 'POST', url: '/api/runs', payload: { problem } })).statusCode).toBe(201)
      await expect
        .poll(async () => (await app.inject({ method: 'GET', url: '/api/runs/current' })).json<RunStatus>().state)
        .toBe('finished')
      const result = await app.inject({ method: 'GET', url: '/api/runs/current/result' })
      expect(result.statusCode).toBe(200)
      expect(result.json()).toMatchObject({ run: { status: 'found', complete: true }, schedules: expect.any(Array) })
    } finally {
      await app.close()
    }
  })
})
