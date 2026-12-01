import { describe, expect, it } from 'vitest'
import { buildApp } from './app.ts'

const app = buildApp()

describe('the server', () => {
  it('says it is up', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/health' })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ status: 'ok' })
  })

  it('an address that is not a route: 404, as JSON', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/no-such-thing' })
    expect(response.statusCode).toBe(404)
    expect(response.headers['content-type']).toMatch(/application\/json/)
  })
})
