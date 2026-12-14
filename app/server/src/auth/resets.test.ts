import type { ApiError, ResetInfo } from '@schedule-search/shared'
import type { FastifyInstance } from 'fastify'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { openDatabase } from '../db/database.ts'
import { memoryMailer } from '../mail/mailer.ts'
import { OWNER, signUp, testApp } from './test/signUp.ts'

const APP_URL = 'https://shifts.example'
let db: DatabaseSync
let app: FastifyInstance
let mailer: ReturnType<typeof memoryMailer>
let owner: string
beforeEach(async () => {
  db = openDatabase(':memory:')
  mailer = memoryMailer()
  app = testApp({ db, mailer, appUrl: APP_URL })
  owner = await signUp(app)
})
afterEach(async () => {
  vi.useRealTimers()
  await app.close()
  db.close()
})

const forgot = (email: string, headers: Record<string, string> = {}) =>
  app.inject({ method: 'POST', url: '/api/auth/forgot', payload: { email }, headers })
const reset = (token: string, password: string) =>
  app.inject({ method: 'POST', url: '/api/auth/reset', payload: { token, password } })
const login = (password: string) =>
  app.inject({ method: 'POST', url: '/api/auth/login', payload: { email: OWNER.email, password } })
/** The token in the last email's link */
const lastToken = () => /\/reset\/([A-Za-z0-9_-]{43})/.exec(mailer.sent.at(-1)!.text)![1]

describe('asking for a link', () => {
  it('an owner gets an email in Hebrew, with a link to the site that works for an hour', async () => {
    const response = await forgot(' Dana@Example.com ')
    expect(response.statusCode).toBe(202)
    expect(mailer.sent).toHaveLength(1)
    const [email] = mailer.sent
    expect(email.to).toBe('dana@example.com')
    expect(email.text).toContain(`${APP_URL}/reset/`)
    expect(email.text).toContain('בתוקף שעה')
    expect(email.text).toContain('שלום Dana')
  })

  it('an email with no account: the very same answer, and no email', async () => {
    const known = await forgot('dana@example.com')
    const unknown = await forgot('nobody@example.com')
    expect(unknown.statusCode).toBe(known.statusCode)
    expect(unknown.body).toBe(known.body)
    expect(mailer.sent).toHaveLength(1)
  })

  it('the link goes to the site set up, never to a Host the request made up', async () => {
    await forgot('dana@example.com', { host: 'evil.example', 'x-forwarded-host': 'evil.example' })
    expect(mailer.sent[0].text).toContain(`${APP_URL}/reset/`)
    expect(mailer.sent[0].text).not.toContain('evil.example')
  })

  it('keeps only the hash of the link', async () => {
    await forgot('dana@example.com')
    expect(String(db.prepare('SELECT token_hash FROM password_resets').get()?.token_hash)).not.toContain(lastToken())
  })

  it('3 an hour for an email: more get the same answer, and no email', async () => {
    for (let i = 0; i < 5; i++) expect((await forgot('dana@example.com')).statusCode).toBe(202)
    expect(mailer.sent).toHaveLength(3)
  })
})

describe('choosing a new password', () => {
  it('the link says whose it is; one that is not: 404', async () => {
    await forgot('dana@example.com')
    const info = await app.inject({ method: 'GET', url: `/api/auth/reset/${lastToken()}` })
    expect(info.json<ResetInfo>()).toEqual({ email: 'dana@example.com' })
    expect((await app.inject({ method: 'GET', url: `/api/auth/reset/${'A'.repeat(43)}` })).statusCode).toBe(404)
  })

  it('the new password works, the old does not, and every sign-in ends', async () => {
    await forgot('dana@example.com')
    const response = await reset(lastToken(), 'a brand new password')
    expect(response.statusCode).toBe(204)
    expect(response.cookies).toEqual([]) // not signed in by the link (OWASP)
    expect((await login(OWNER.password)).statusCode).toBe(401)
    expect((await login('a brand new password')).statusCode).toBe(200)
    expect((await app.inject({ method: 'GET', url: '/api/me', headers: { cookie: owner } })).statusCode).toBe(401)
  })

  it('a link works once', async () => {
    await forgot('dana@example.com')
    const token = lastToken()
    await reset(token, 'a brand new password')
    const again = await reset(token, 'another new password')
    expect(again.statusCode).toBe(404)
    expect(again.json<ApiError>().error).toBe('noReset')
  })

  it('a newer link replaces the older one', async () => {
    await forgot('dana@example.com')
    const older = lastToken()
    await forgot('dana@example.com')
    expect((await reset(older, 'a brand new password')).statusCode).toBe(404)
    expect((await reset(lastToken(), 'a brand new password')).statusCode).toBe(204)
  })

  it('ends after an hour', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-10T10:00:00Z'), toFake: ['Date'] })
    await forgot('dana@example.com')
    vi.setSystemTime(new Date('2026-12-10T11:01:00Z'))
    expect((await reset(lastToken(), 'a brand new password')).statusCode).toBe(404)
  })

  it('a weak password: refused, and the link still works', async () => {
    await forgot('dana@example.com')
    expect((await reset(lastToken(), 'password123')).json<ApiError>().passwordProblem).toBe('common')
    expect((await reset(lastToken(), 'a brand new password')).statusCode).toBe(204)
  })
})
