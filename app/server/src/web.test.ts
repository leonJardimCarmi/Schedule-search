import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildApp } from './app.ts'

// A small built site, like web/dist after "npm run build"
let root: string
let app: FastifyInstance
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'schedule-search-web-'))
  mkdirSync(join(root, 'assets'))
  writeFileSync(join(root, 'index.html'), '<!doctype html><title>the site</title>')
  writeFileSync(join(root, 'assets', 'index-HcpjC2C4.js'), 'console.log(1)')
  writeFileSync(join(root, 'sw.js'), 'self.addEventListener("fetch", () => {})')
  writeFileSync(join(root, 'manifest.webmanifest'), '{"name": "the site"}')
  app = buildApp({ webRoot: root })
})
afterAll(async () => {
  await app.close()
  rmSync(root, { recursive: true, force: true })
})

const get = (url: string) => app.inject({ method: 'GET', url })

describe('the built site, served by the server', () => {
  it('/ is index.html, which the browser asks for again every time', async () => {
    const response = await get('/')
    expect(response.statusCode).toBe(200)
    expect(response.headers['content-type']).toMatch(/text\/html/)
    expect(response.body).toContain('the site')
    expect(response.headers['cache-control']).toBe('no-cache')
  })

  it.each(['/schedules', '/schedules/3', '/run', '/run?x=1'])('the page %s is index.html too (its router shows it)', async (url) => {
    const response = await get(url)
    expect(response.statusCode).toBe(200)
    expect(response.body).toContain('the site')
    expect(response.headers['cache-control']).toBe('no-cache')
  })

  it('a file under assets/ (its name has a hash) is kept by the browser', async () => {
    const response = await get('/assets/index-HcpjC2C4.js')
    expect(response.statusCode).toBe(200)
    expect(response.headers['content-type']).toMatch(/javascript/)
    expect(response.headers['cache-control']).toBe('public, max-age=31536000, immutable')
  })

  it('the service worker is asked for again every time, so a new one reaches the phones (7.5)', async () => {
    const response = await get('/sw.js')
    expect(response.statusCode).toBe(200)
    expect(response.headers['content-type']).toMatch(/javascript/)
    expect(response.headers['cache-control']).toBe('no-cache')
  })

  it('the manifest is served as one, which the phone needs to offer "add to home screen"', async () => {
    const response = await get('/manifest.webmanifest')
    expect(response.statusCode).toBe(200)
    expect(response.headers['content-type']).toMatch(/^application\/manifest\+json/)
  })

  it('a file that is not there is a 404, not the page', async () => {
    const response = await get('/assets/index-OLD.js')
    expect(response.statusCode).toBe(404)
    expect(response.json()).toMatchObject({ error: 'notFound' })
  })

  it('/api stays the API: its routes, and JSON (not the page) for an address it does not have', async () => {
    expect((await get('/api/health')).json()).toMatchObject({ status: 'ok' })
    // Not signed in, so the server says that first, as JSON (A22)
    const missing = await get('/api/no-such-thing')
    expect(missing.statusCode).toBe(401)
    expect(missing.json()).toMatchObject({ error: 'notSignedIn' })
  })

  it('only GET gets a page: a POST to a page address is a 404', async () => {
    expect((await app.inject({ method: 'POST', url: '/schedules' })).statusCode).toBe(404)
  })

  it('nothing outside the folder can be read', async () => {
    for (const url of ['/../package.json', '/%2e%2e/package.json', '/assets/..%2f..%2fpackage.json']) {
      const response = await get(url)
      expect(response.body).not.toContain('"name"')
    }
  })
})

describe('without a built site', () => {
  it('only /api: / is a JSON 404', async () => {
    const apiOnly = buildApp()
    const response = await apiOnly.inject({ method: 'GET', url: '/' })
    expect(response.statusCode).toBe(404)
    expect(response.json()).toMatchObject({ error: 'notFound' })
  })
})
