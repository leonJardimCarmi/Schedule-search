import { readFileSync } from 'node:fs'
import type { ApiError, DocumentSaved, StoredDocument } from '@schedule-search/shared'
import type { FastifyInstance } from 'fastify'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createSession } from '../auth/sessions.ts'
import { signUp, testApp } from '../auth/test/signUp.ts'
import { openDatabase } from '../db/database.ts'

const weekResult: unknown = JSON.parse(
  readFileSync(new URL('../../../../contract/examples/example_week.result.json', import.meta.url), 'utf8'),
)

let db: DatabaseSync
let app: FastifyInstance
let cookie: string
beforeEach(async () => {
  db = openDatabase(':memory:')
  app = testApp({ db })
  cookie = await signUp(app)
})
afterEach(async () => {
  await app.close()
  db.close()
})

const get = (kind: string, as = cookie) =>
  app.inject({ method: 'GET', url: `/api/documents/${kind}`, headers: { cookie: as } })
const put = (kind: string, payload: object, as = cookie) =>
  app.inject({ method: 'PUT', url: `/api/documents/${kind}`, payload, headers: { cookie: as } })
const remove = (kind: string, version: string) =>
  app.inject({ method: 'DELETE', url: `/api/documents/${kind}?version=${version}`, headers: { cookie } })

describe('a business document over HTTP', () => {
  it('nothing saved yet: 404', async () => {
    const response = await get('draft')
    expect(response.statusCode).toBe(404)
    expect(response.json<ApiError>().error).toBe('noDocument')
  })

  it('saved, then read back with its version', async () => {
    expect((await put('draft', { content: { period: 'dec' }, version: 0 })).json<DocumentSaved>()).toEqual({
      version: 1,
    })
    expect((await put('draft', { content: { period: 'jan' }, version: 1 })).json<DocumentSaved>()).toEqual({
      version: 2,
    })
    expect((await get('draft')).json<StoredDocument>()).toMatchObject({ content: { period: 'jan' }, version: 2 })
  })

  it('a save from an old version: 409, with the version saved now', async () => {
    await put('draft', { content: { by: 'dana' }, version: 0 })
    await put('draft', { content: { by: 'avi' }, version: 1 })
    const response = await put('draft', { content: { by: 'dana again' }, version: 1 })
    expect(response.statusCode).toBe(409)
    expect(response.json<ApiError>()).toMatchObject({ error: 'versionConflict', currentVersion: 2 })
  })

  it('deleted from its version: 204, and then nothing', async () => {
    await put('handMade', { content: { assignments: {} }, version: 0 })
    expect((await remove('handMade', '0')).statusCode).toBe(409)
    expect((await remove('handMade', '1')).statusCode).toBe(204)
    expect((await get('handMade')).statusCode).toBe(404)
  })

  it('another business sees nothing of it, and keeps its own apart', async () => {
    await put('draft', { content: { secret: 'cafe' }, version: 0 })
    const bakery = await signUp(app, { businessCode: 'bakery', email: 'avi@example.com' })
    expect((await get('draft', bakery)).statusCode).toBe(404)
    await put('draft', { content: { mine: 'bakery' }, version: 0 }, bakery)
    expect((await get('draft')).json<StoredDocument>().content).toEqual({ secret: 'cafe' })
  })

  it.each([
    ['a kind that does not exist', 'secrets', { content: {}, version: 0 }],
    ['content that is not an object', 'draft', { content: [1, 2], version: 0 }],
    ['a version that is not a number', 'draft', { content: {}, version: '1' }],
    ['a field more', 'draft', { content: {}, version: 0, businessId: 2 }],
  ])('refuses %s: 400', async (_name, kind, payload) => {
    const response = await put(kind, payload)
    expect(response.statusCode).toBe(400)
  })

  it('the result in use must be a result of the contract', async () => {
    const good = { fileName: 'example_week.json · 13:42', result: weekResult, chosenRank: null }
    expect((await put('inUse', { content: good, version: 0 })).statusCode).toBe(200)

    const notAResult = { ...good, result: { schedules: 'many' } }
    const response = await put('inUse', { content: notAResult, version: 1 })
    expect(response.statusCode).toBe(400)
    expect(response.json<ApiError>().error).toBe('invalidDocument')
    expect((await put('inUse', { content: { ...good, chosenRank: 0 }, version: 1 })).statusCode).toBe(400)
  })

  it('without signing in: 401; an employee: 403', async () => {
    expect((await get('draft', '')).statusCode).toBe(401)
    const at = new Date().toISOString()
    const avi = Number(
      db.prepare("INSERT INTO people (display_name, created_at) VALUES ('Avi', ?)").run(at).lastInsertRowid,
    )
    db.prepare("INSERT INTO memberships (business_id, person_id, role, created_at) VALUES (1, ?, 'employee', ?)").run(
      avi,
      at,
    )
    const employee = `session=${createSession(db, avi, 1, new Date())}`
    expect((await get('draft', employee)).statusCode).toBe(403)
    expect((await put('draft', { content: {}, version: 0 }, employee)).statusCode).toBe(403)
  })
})
