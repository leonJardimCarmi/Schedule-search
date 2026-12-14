import type { ApiError, EmployeeCode, MyRound, Round, RoundWithSubmissions, Submission } from '@schedule-search/shared'
import type { FastifyInstance } from 'fastify'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sessionCookie, signUp, testApp } from '../auth/test/signUp.ts'
import { openDatabase } from '../db/database.ts'

let db: DatabaseSync
let app: FastifyInstance
let owner: string
let yossi: string
beforeEach(async () => {
  vi.useFakeTimers({ now: new Date('2026-12-13T10:00:00'), toFake: ['Date'] })
  db = openDatabase(':memory:')
  app = testApp({ db })
  owner = await signUp(app)
  yossi = await employee('101', 101)
})
afterEach(async () => {
  vi.useRealTimers()
  await app.close()
  db.close()
})

/** An employee of the problem, activated: their Cookie header */
async function employee(username: string, employeeId: number, cookie = owner): Promise<string> {
  const made = await app.inject({
    method: 'POST',
    url: '/api/team/employees',
    payload: { username, employeeId },
    headers: { cookie },
  })
  const { code } = made.json<EmployeeCode>()
  const activated = await app.inject({
    method: 'POST',
    url: '/api/auth/activate',
    payload: {
      businessCode: db.prepare('SELECT code FROM businesses ORDER BY id DESC').get()?.code,
      username,
      code,
      displayName: username,
      password: 'a long enough password',
    },
  })
  return sessionCookie(activated)
}

const january = { period: { start: '2027-01-01', end: '2027-01-31' }, deadline: '2026-12-20' }
const open = (body: object = january, cookie = owner) =>
  app.inject({ method: 'POST', url: '/api/rounds', payload: body, headers: { cookie } })
const current = (cookie = owner) => app.inject({ method: 'GET', url: '/api/rounds/current', headers: { cookie } })
const mine = (cookie = yossi) => app.inject({ method: 'GET', url: '/api/my/round', headers: { cookie } })
const sendAvailability = (payload: object, cookie = yossi) =>
  app.inject({ method: 'PUT', url: '/api/my/round', payload, headers: { cookie } })
const close = () => app.inject({ method: 'POST', url: '/api/rounds/current/close', headers: { cookie: owner } })

const lines = [
  { date: '2027-01-03', type: 'unavailable' },
  { date: '2027-01-04', type: 'preferred' },
  { date: '2027-01-05', time: '08:00-14:00', type: 'available', double: true },
]

describe('a round of sending availability', () => {
  it('the manager opens it; it is open, and nothing was sent yet', async () => {
    const response = await open()
    expect(response.statusCode).toBe(201)
    expect(response.json<Round>()).toMatchObject({ ...january, open: true })
    expect((await current()).json<RoundWithSubmissions>().submissions).toEqual([])
  })

  it('the employee sees it, with nothing of theirs yet', async () => {
    await open()
    expect((await mine()).json<MyRound>()).toMatchObject({ round: { ...january, open: true }, mine: null })
  })

  it('before any round: none, for both', async () => {
    expect((await current()).json<ApiError>().error).toBe('noRound')
    expect((await mine()).json<MyRound>()).toEqual({ round: null, mine: null })
  })

  it('after one is closed, the next is the current one', async () => {
    await open()
    await close()
    const february = { period: { start: '2027-02-01', end: '2027-02-28' }, deadline: '2026-12-27' }
    await open(february)
    expect((await current()).json<RoundWithSubmissions>().round).toMatchObject({ ...february, open: true })
    expect((await mine()).json<MyRound>().round).toMatchObject(february)
  })

  it('closing with no open round: 404', async () => {
    expect((await close()).json<ApiError>().error).toBe('noRound')
    await open()
    await close()
    expect((await close()).statusCode).toBe(404)
  })

  it('one open at a time', async () => {
    await open()
    expect((await open()).json<ApiError>().error).toBe('roundOpen')
  })

  it.each([
    ['a last day that has passed', { ...january, deadline: '2026-12-12' }],
    ['a period that ends before it starts', { ...january, period: { start: '2027-01-31', end: '2027-01-01' } }],
    ['a date that does not exist', { ...january, period: { start: '2027-02-01', end: '2027-02-31' } }],
    ['a period of more than a year', { ...january, period: { start: '2027-01-01', end: '2028-06-30' } }],
    ['not a date', { ...january, deadline: 'soon' }],
  ])('refuses %s', async (_name, body) => {
    expect((await open(body)).statusCode).toBe(400)
  })
})

describe('sending availability', () => {
  beforeEach(async () => {
    await open()
  })

  it('the lines of the contract, and a note: kept, and the manager sees them', async () => {
    const response = await sendAvailability({ lines, note: ' בחופש בשבוע הראשון ' })
    expect(response.statusCode).toBe(200)
    expect(response.json<Submission>()).toMatchObject({ employeeId: 101, lines, note: 'בחופש בשבוע הראשון' })
    expect((await mine()).json<MyRound>().mine?.lines).toEqual(lines)
    const seen = (await current()).json<RoundWithSubmissions>().submissions
    expect(seen).toMatchObject([{ employeeId: 101, lines }])
  })

  it('sent again before the last day: replaces what was sent', async () => {
    await sendAvailability({ lines })
    await sendAvailability({ lines: [lines[0]] })
    const seen = (await current()).json<RoundWithSubmissions>().submissions
    expect(seen).toHaveLength(1)
    expect(seen[0].lines).toEqual([lines[0]])
    expect(seen[0].note).toBeNull()
  })

  it('each employee apart', async () => {
    const avi = await employee('102', 102)
    await sendAvailability({ lines })
    await sendAvailability({ lines: [lines[1]] }, avi)
    expect((await mine(avi)).json<MyRound>().mine?.lines).toEqual([lines[1]])
    expect((await current()).json<RoundWithSubmissions>().submissions.map((s) => s.employeeId)).toEqual([101, 102])
  })

  it.each([
    ['a line outside the period', [{ date: '2027-02-01', type: 'available' }]],
    ['a date that does not exist', [{ date: '2027-01-32', type: 'available' }]],
    ['a type that is not one', [{ date: '2027-01-03', type: 'maybe' }]],
    ['hours not in the form 08:00-14:00', [{ date: '2027-01-03', time: '8-14', type: 'available' }]],
    ['a field more', [{ date: '2027-01-03', type: 'available', shift: 'M' }]],
  ])('refuses %s', async (_name, bad) => {
    expect((await sendAvailability({ lines: bad })).statusCode).toBe(400)
  })

  it('a note of 500 characters at most', async () => {
    expect((await sendAvailability({ lines, note: 'א'.repeat(500) })).statusCode).toBe(200)
    expect((await sendAvailability({ lines, note: 'א'.repeat(501) })).statusCode).toBe(400)
  })

  it('a date inside the period that does not exist', async () => {
    await close()
    await open({ period: { start: '2027-01-01', end: '2027-03-31' }, deadline: '2026-12-20' })
    expect((await sendAvailability({ lines: [{ date: '2027-02-30', type: 'available' }] })).statusCode).toBe(400)
  })

  it('closed by the manager: nothing more is sent', async () => {
    expect((await close()).statusCode).toBe(204)
    expect((await mine()).json<MyRound>().round?.open).toBe(false)
    expect((await sendAvailability({ lines })).json<ApiError>().error).toBe('roundClosed')
  })

  it('after its last day: closed, even if nobody closed it', async () => {
    vi.setSystemTime(new Date('2026-12-20T23:59:00'))
    expect((await sendAvailability({ lines })).statusCode).toBe(200)
    vi.setSystemTime(new Date('2026-12-21T00:01:00'))
    expect((await sendAvailability({ lines })).json<ApiError>().error).toBe('roundClosed')
    // A new round may open: the one whose day passed is closed by it
    expect((await open({ ...january, deadline: '2026-12-25' })).statusCode).toBe(201)
  })

  it('the owner, who is no employee of the problem, sends nothing: 403', async () => {
    expect((await sendAvailability({ lines }, owner)).statusCode).toBe(403)
  })

  it('another business sees nothing of it', async () => {
    await sendAvailability({ lines })
    const bakery = await signUp(app, { businessCode: 'bakery', email: 'baker@example.com' })
    expect((await current(bakery)).statusCode).toBe(404)
    const theirs = await employee('101', 101, bakery)
    expect((await mine(theirs)).json<MyRound>()).toEqual({ round: null, mine: null })
  })
})
