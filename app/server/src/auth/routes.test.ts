import type { ApiError, Me } from '@schedule-search/shared'
import type { FastifyInstance } from 'fastify'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDatabase } from '../db/database.ts'
import { createSession } from './sessions.ts'
import { OWNER, sessionCookie, signUp, testApp } from './test/signUp.ts'

let db: DatabaseSync
let app: FastifyInstance
beforeEach(() => {
  db = openDatabase(':memory:')
  app = testApp({ db })
})
afterEach(async () => {
  await app.close()
  db.close()
})

const register = (body: object) =>
  app.inject({ method: 'POST', url: '/api/auth/register', payload: { ...OWNER, ...body } })
const login = (email: string, password: string, headers = {}) =>
  app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password }, headers })
const me = (cookie?: string) => app.inject({ method: 'GET', url: '/api/me', headers: cookie ? { cookie } : {} })
const count = (table: 'businesses' | 'people' | 'sessions') =>
  Number(db.prepare(`SELECT count(*) AS n FROM ${table}`).get()?.n)

describe('signing up: a new business and its owner', () => {
  it('makes the business, signs the owner in, and says who they are', async () => {
    const response = await register({})
    expect(response.statusCode).toBe(201)
    const expected: Me = {
      person: { id: 1, displayName: 'Dana', email: 'dana@example.com' },
      business: { id: 1, name: 'Cafe', code: 'cafe-tlv' },
      role: 'owner',
    }
    expect(response.json()).toEqual(expected)
    expect((await me(sessionCookie(response))).json()).toEqual(expected)
  })

  it('sets a cookie the page cannot read, that other sites do not send, for 30 days', async () => {
    const cookie = (await register({})).cookies.find((c) => c.name === 'session')
    expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/', maxAge: 30 * 24 * 60 * 60 })
    expect(cookie?.secure).toBeFalsy()
  })

  it('sends the cookie only over HTTPS when the server is set so', async () => {
    const secureApp = testApp({ secureCookies: true })
    const cookie = (await secureApp.inject({ method: 'POST', url: '/api/auth/register', payload: OWNER })).cookies[0]
    expect(cookie.secure).toBe(true)
    await secureApp.close()
  })

  it('keeps a hash of the password, never the password', async () => {
    await register({})
    const stored = String(db.prepare('SELECT password_hash FROM people').get()?.password_hash)
    expect(stored).toMatch(/^scrypt\$/)
    expect(stored).not.toContain(OWNER.password)
  })

  it('takes the business code in small letters, and the names without spaces around them', async () => {
    const response = await register({ businessCode: ' Cafe-TLV ', businessName: '  Cafe  ', displayName: ' Dana ' })
    expect(response.json<Me>()).toMatchObject({
      business: { code: 'cafe-tlv', name: 'Cafe' },
      person: { displayName: 'Dana' },
    })
  })

  it.each([
    ['businessCode', { businessCode: 'my cafe' }],
    ['businessCode', { businessCode: 'ab' }],
    ['businessName', { businessName: '   ' }],
    ['displayName', { displayName: '' }],
    ['email', { email: 'dana-at-example.com' }],
  ])('names the field that is wrong (%s)', async (field, body) => {
    const response = await register(body)
    expect(response.statusCode).toBe(400)
    expect(response.json<ApiError>()).toMatchObject({ error: 'invalidField', field })
    expect(count('businesses')).toBe(0)
  })

  it('says why a password is not good enough', async () => {
    expect((await register({ password: 'short' })).json<ApiError>()).toMatchObject({
      error: 'weakPassword',
      passwordProblem: 'tooShort',
    })
    expect((await register({ password: 'password123' })).json<ApiError>().passwordProblem).toBe('common')
    expect((await register({ password: 'dana@example.com' })).json<ApiError>().passwordProblem).toBe('likeEmail')
  })

  it('refuses an email that has an account, in any letter case, and adds nothing', async () => {
    await register({})
    const response = await register({ email: 'DANA@example.com', businessCode: 'other' })
    expect(response.statusCode).toBe(409)
    expect(response.json<ApiError>().error).toBe('emailTaken')
    expect(count('businesses')).toBe(1)
  })

  it('refuses a business code another business has', async () => {
    await register({})
    const response = await register({ email: 'avi@example.com' })
    expect(response.statusCode).toBe(409)
    expect(response.json<ApiError>().error).toBe('businessCodeTaken')
    expect(count('people')).toBe(1)
  })

  it('refuses a field that is not part of signing up', async () => {
    const response = await register({ role: 'owner' })
    expect(response.json<ApiError>().error).toBe('invalidRequest')
  })

  it('allows 10 new businesses an hour from one address', async () => {
    for (let i = 0; i < 10; i++) await register({ businessCode: `cafe-${i}`, email: `owner${i}@example.com` })
    const response = await register({ businessCode: 'cafe-x', email: 'x@example.com' })
    expect(response.statusCode).toBe(429)
    expect(response.json<ApiError>().error).toBe('tooManyAttempts')
  })
})

describe('signing in and out', () => {
  beforeEach(async () => {
    await register({})
  })

  it('signs in with the right password, in any letter case of the email', async () => {
    const response = await login('Dana@Example.com', OWNER.password)
    expect(response.statusCode).toBe(200)
    expect(response.json<Me>().role).toBe('owner')
    expect((await me(sessionCookie(response))).statusCode).toBe(200)
  })

  it('the same answer for a wrong password and for an email with no account', async () => {
    const wrongPassword = await login(OWNER.email, 'not the password')
    const noAccount = await login('nobody@example.com', OWNER.password)
    expect(wrongPassword.statusCode).toBe(401)
    expect(noAccount.statusCode).toBe(401)
    expect(wrongPassword.json()).toEqual(noAccount.json())
    expect(wrongPassword.cookies).toEqual([])
  })

  it('after 10 wrong passwords for an email, waits, even with the right one', async () => {
    for (let i = 0; i < 10; i++) expect((await login(OWNER.email, `wrong ${i}`)).statusCode).toBe(401)
    const response = await login(OWNER.email, OWNER.password)
    expect(response.statusCode).toBe(429)
    expect(response.json<ApiError>().retryAfterSeconds).toBeGreaterThan(0)
    expect(Number(response.headers['retry-after'])).toBe(response.json<ApiError>().retryAfterSeconds)
  })

  it('wrong passwords for one email do not hold back another', async () => {
    await register({ email: 'avi@example.com', businessCode: 'bakery' })
    for (let i = 0; i < 10; i++) await login(OWNER.email, `wrong ${i}`)
    expect((await login('avi@example.com', OWNER.password)).statusCode).toBe(200)
  })

  it('signing out ends the session, and clears the cookie', async () => {
    const cookie = sessionCookie(await login(OWNER.email, OWNER.password))
    const response = await app.inject({ method: 'POST', url: '/api/auth/logout', headers: { cookie } })
    expect(response.statusCode).toBe(204)
    expect(response.cookies[0]).toMatchObject({ name: 'session', value: '' })
    expect((await me(cookie)).statusCode).toBe(401)
  })
})

describe('who may ask what', () => {
  it('without signing in: only health, and signing in, are open', async () => {
    expect((await app.inject({ method: 'GET', url: '/api/health' })).statusCode).toBe(200)
    for (const url of ['/api/me', '/api/runs/current']) {
      const response = await app.inject({ method: 'GET', url })
      expect(response.statusCode, url).toBe(401)
      expect(response.json<ApiError>().error).toBe('notSignedIn')
    }
    expect((await app.inject({ method: 'POST', url: '/api/check', payload: {} })).statusCode).toBe(401)
  })

  it('a cookie that is not a session: 401, and the browser is told to forget it', async () => {
    const response = await me('session=made-up')
    expect(response.statusCode).toBe(401)
    expect(response.cookies[0]).toMatchObject({ name: 'session', value: '' })
  })

  it('a request that changes something, from another site: 403', async () => {
    const response = await login(OWNER.email, OWNER.password, { origin: 'https://evil.example' })
    expect(response.statusCode).toBe(403)
    expect(response.json<ApiError>().error).toBe('badOrigin')
  })

  it('a request from this site itself passes', async () => {
    await register({})
    const response = await login(OWNER.email, OWNER.password, {
      host: '127.0.0.1:3000',
      origin: 'http://127.0.0.1:3000',
    })
    expect(response.statusCode).toBe(200)
  })

  it('an employee may not run searches or checks', async () => {
    await signUp(app)
    const at = new Date().toISOString()
    const employee = Number(
      db.prepare("INSERT INTO people (display_name, created_at) VALUES ('Avi', ?)").run(at).lastInsertRowid,
    )
    db.prepare("INSERT INTO memberships (business_id, person_id, role, created_at) VALUES (1, ?, 'employee', ?)").run(
      employee,
      at,
    )
    const cookie = `session=${createSession(db, employee, 1, new Date())}`

    expect((await me(cookie)).json<Me>().role).toBe('employee')
    for (const [method, url] of [
      ['POST', '/api/runs'],
      ['GET', '/api/runs/current'],
      ['POST', '/api/check'],
      ['POST', '/api/explain'],
    ] as const) {
      const response = await app.inject({
        method,
        url,
        payload: method === 'POST' ? {} : undefined,
        headers: { cookie },
      })
      expect(response.statusCode, url).toBe(403)
      expect(response.json<ApiError>().error).toBe('notAllowed')
    }
  })
})
