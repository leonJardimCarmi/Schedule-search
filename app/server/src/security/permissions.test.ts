// Who may reach each address of the API (A22, step 6.7): the whole table in
// one place. Every address the server has must be in it, so a new address
// cannot be added without deciding who may use it; and every one is asked,
// as each kind of person, to see that it answers as the table says.
import type { EmployeeCode, InviteCreated } from '@schedule-search/shared'
import type { FastifyInstance } from 'fastify'
import type { DatabaseSync } from 'node:sqlite'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createSession } from '../auth/sessions.ts'
import { sessionCookie, signUp, testApp } from '../auth/test/signUp.ts'
import { openDatabase } from '../db/database.ts'
import { fakeEngine } from '../engine/test/fakeEngine.ts'

type Who = 'nobody' | 'employee' | 'manager' | 'owner'
const signedIn: Who[] = ['employee', 'manager', 'owner']
const managers: Who[] = ['manager', 'owner']

/** The table: "METHOD address" -> who may reach it */
const ACCESS: Record<string, Who[] | 'open'> = {
  'GET /api/health': 'open',
  'POST /api/auth/register': 'open',
  'POST /api/auth/login': 'open',
  'POST /api/auth/logout': 'open',
  'POST /api/auth/employee-login': 'open',
  'POST /api/auth/activate': 'open',
  'POST /api/auth/forgot': 'open',
  'GET /api/auth/reset/:token': 'open',
  'POST /api/auth/reset': 'open',
  'GET /api/invites/:token': 'open',
  'POST /api/invites/:token/accept': 'open',

  'GET /api/me': signedIn,
  'GET /api/my/shifts': signedIn,
  'GET /api/my/round': signedIn,
  // Signed in, and then the handler asks: an employee of the problem only (403 for others)
  'PUT /api/my/round': ['employee'],

  'GET /api/documents/:kind': managers,
  'PUT /api/documents/:kind': managers,
  'DELETE /api/documents/:kind': managers,
  'POST /api/runs': managers,
  'GET /api/runs/current': managers,
  'POST /api/runs/current/stop': managers,
  'GET /api/runs/current/result': managers,
  'GET /api/runs/current/events': managers,
  'POST /api/check': managers,
  'POST /api/explain': managers,
  'GET /api/team': managers,
  'POST /api/rounds': managers,
  'GET /api/rounds/current': managers,
  'POST /api/rounds/current/close': managers,
  'DELETE /api/team/members/:personId': managers,
  'POST /api/team/employees': managers,
  'POST /api/team/employees/:personId/reset': managers,

  'POST /api/team/invites': ['owner'],
  'DELETE /api/team/invites/:id': ['owner'],
}

/** An address with its parts filled in: none of them exists, so nothing is changed by asking */
const fill = (url: string) =>
  url.replace(':kind', 'draft').replace(':token', 'A'.repeat(43)).replace(':id', '999').replace(':personId', '999')

let db: DatabaseSync
let app: FastifyInstance
const cookies: Partial<Record<Who, string>> = {}

beforeAll(async () => {
  db = openDatabase(':memory:')
  app = testApp({ db, engine: { found: true, command: fakeEngine('quick'), source: 'build' } })
  cookies.owner = await signUp(app)
  const invited = (
    await app.inject({
      method: 'POST',
      url: '/api/team/invites',
      payload: { email: 'avi@example.com' },
      headers: { cookie: cookies.owner },
    })
  ).json<InviteCreated>()
  cookies.manager = sessionCookie(
    await app.inject({
      method: 'POST',
      url: `/api/invites/${invited.path.replace('/join/', '')}/accept`,
      payload: { displayName: 'Avi', password: 'avi has a long password' },
    }),
  )
  const { code } = (
    await app.inject({
      method: 'POST',
      url: '/api/team/employees',
      payload: { username: '101', employeeId: 101 },
      headers: { cookie: cookies.owner },
    })
  ).json<EmployeeCode>()
  cookies.employee = sessionCookie(
    await app.inject({
      method: 'POST',
      url: '/api/auth/activate',
      payload: {
        businessCode: 'cafe-tlv',
        username: '101',
        code,
        displayName: 'Yossi',
        password: 'yossi long password',
      },
    }),
  )
})
// A fresh session for each person before each request: asking to sign out
// (POST /api/auth/logout) really signs out, and no request may depend on another
const personOf: Partial<Record<Who, number>> = {}
beforeAll(() => {
  for (const who of ['owner', 'manager', 'employee'] as const) {
    personOf[who] = Number(db.prepare('SELECT person_id FROM memberships WHERE role = ?').get(who)?.person_id)
  }
})
beforeEach(() => {
  for (const who of ['owner', 'manager', 'employee'] as const) {
    cookies[who] = `session=${createSession(db, personOf[who]!, 1, new Date())}`
  }
})
afterAll(async () => {
  await app.close()
  db.close()
})

/** Every address of the API, as the server added it (HEAD comes with every GET by itself) */
const apiRoutes = () =>
  app.routeList
    .filter((route) => route.url.startsWith('/api/') && route.method !== 'HEAD')
    .map((route) => `${route.method} ${route.url}`)

describe('the table of who may reach what', () => {
  it('has every address of the API, and only those', () => {
    expect(apiRoutes().sort()).toEqual(Object.keys(ACCESS).sort())
  })

  const asks = Object.entries(ACCESS).flatMap(([route, access]) =>
    (['nobody', 'employee', 'manager', 'owner'] as Who[]).map((who) => ({ route, access, who })),
  )

  it.each(asks)('$route as $who', async ({ route, access, who }) => {
    const [method, url] = route.split(' ')
    const response = await app.inject({
      method: method as 'GET',
      url: fill(url),
      // A body that is not a right request: an address that lets this person
      // in says what is wrong with it (400), and nothing is done
      ...(method === 'POST' || method === 'PUT' ? { payload: {} } : {}),
      headers: who === 'nobody' ? {} : { cookie: cookies[who] },
    })
    const allowed = access === 'open' || access.includes(who)
    if (allowed) {
      expect([401, 403], `${response.statusCode}: ${response.body}`).not.toContain(response.statusCode)
    } else {
      expect(response.statusCode).toBe(who === 'nobody' ? 401 : 403)
    }
  })
})

describe('security headers', () => {
  it('every answer: not sniffed, not framed, no address with a token sent away', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/health' })
    expect(response.headers).toMatchObject({
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'referrer-policy': 'same-origin',
    })
    expect(response.headers['content-security-policy']).toContain("frame-ancestors 'none'")
    expect(response.headers['content-security-policy']).toContain("script-src 'self';")
    expect(response.headers['content-security-policy']).not.toContain('unsafe-eval')
  })

  it("the API's answers are not kept in the browser's cache", async () => {
    const response = await app.inject({ method: 'GET', url: '/api/me', headers: { cookie: cookies.employee } })
    expect(response.headers['cache-control']).toBe('no-store')
  })
})
