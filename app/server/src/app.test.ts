import { describe, expect, it } from 'vitest'
import { buildApp } from './app.ts'
import { signUp, testApp } from './auth/test/signUp.ts'

describe('the server', () => {
  it('says it is up, and that it has no engine when none was found', async () => {
    const response = await buildApp().inject({ method: 'GET', url: '/api/health' })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ status: 'ok', engine: 'missing' })
  })

  it('says when it has an engine, without saying where', async () => {
    const app = buildApp({ engine: { found: true, command: { file: '/x/schedule_search', args: [] }, source: 'build' } })
    const response = await app.inject({ method: 'GET', url: '/api/health' })
    expect(response.json()).toEqual({ status: 'ok', engine: 'found' })
  })

  it('an address that is not a route: 404, as JSON', async () => {
    const app = testApp()
    const headers = { cookie: await signUp(app) }
    const response = await app.inject({ method: 'GET', url: '/api/no-such-thing', headers })
    expect(response.statusCode).toBe(404)
    expect(response.headers['content-type']).toMatch(/application\/json/)
  })
})
