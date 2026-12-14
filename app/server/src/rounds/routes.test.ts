import type {
  ApiError,
  EmployeeCode,
  MyRound,
  Round,
  RoundShift,
  RoundWithSubmissions,
  Submission,
} from '@schedule-search/shared'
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

/** The period's shifts, as the site sends them: one with a name and a role, and a night */
const shifts: RoundShift[] = [
  { id: '0103-M', date: '2027-01-03', time: '07:00-15:00', name: 'פתיחה', role: 'cashier' },
  { id: '0103-E', date: '2027-01-03', time: '15:00-23:00', name: 'ערב' },
  { id: '0104-N', date: '2027-01-04', time: '23:00-07:00' },
]
const january = { period: { start: '2027-01-01', end: '2027-01-31' }, deadline: '2026-12-20', shifts }
const open = (body: object = january, cookie = owner) =>
  app.inject({ method: 'POST', url: '/api/rounds', payload: body, headers: { cookie } })
const current = (cookie = owner) => app.inject({ method: 'GET', url: '/api/rounds/current', headers: { cookie } })
const mine = (cookie = yossi) => app.inject({ method: 'GET', url: '/api/my/round', headers: { cookie } })
const sendAvailability = (payload: object, cookie = yossi) =>
  app.inject({ method: 'PUT', url: '/api/my/round', payload, headers: { cookie } })
const close = () => app.inject({ method: 'POST', url: '/api/rounds/current/close', headers: { cookie: owner } })

const answers = [
  { shift: '0103-M', type: 'preferred' },
  { shift: '0104-N', type: 'available' },
]
const days = [{ date: '2027-01-03', double: true, hours: ['12:00-15:30', '17:30-00:00'] }]
const fiveHours = ['06:00-07:00', '08:00-09:00', '10:00-11:00', '12:00-13:00', '14:00-15:00']

describe('a round of sending availability', () => {
  it('the manager opens it with the shifts; it is open, and nothing was sent yet', async () => {
    const response = await open()
    expect(response.statusCode).toBe(201)
    expect(response.json<Round>()).toMatchObject({ ...january, open: true })
    expect((await current()).json<RoundWithSubmissions>().submissions).toEqual([])
  })

  it('the employee sees it, with its shifts and nothing of theirs yet', async () => {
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
    const february = {
      period: { start: '2027-02-01', end: '2027-02-28' },
      deadline: '2026-12-27',
      shifts: [{ id: '0201-M', date: '2027-02-01', time: '07:00-15:00' }],
    }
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
    ['no shifts', { ...january, shifts: [] }],
    ['a shift outside the period', { ...january, shifts: [{ ...shifts[0], date: '2027-02-01' }] }],
    ['a shift twice', { ...january, shifts: [shifts[0], { ...shifts[0], date: '2027-01-05' }] }],
    ['a start that is not an hour', { ...january, shifts: [{ ...shifts[0], time: '25:00-07:00' }] }],
    ['an end that is not an hour', { ...january, shifts: [{ ...shifts[0], time: '07:00-15:60' }] }],
    ['a field more', { ...january, shifts: [{ ...shifts[0], min: 1 }] }],
  ])('refuses %s', async (_name, body) => {
    expect((await open(body)).statusCode).toBe(400)
  })
})

describe('sending availability', () => {
  beforeEach(async () => {
    await open()
  })

  it('an answer for each shift, a day with hours and a double, and a note: kept, and the manager sees them', async () => {
    const response = await sendAvailability({ answers, days, note: ' בחופש בשבוע הראשון ' })
    expect(response.statusCode).toBe(200)
    expect(response.json<Submission>()).toMatchObject({ employeeId: 101, answers, days, note: 'בחופש בשבוע הראשון' })
    expect((await mine()).json<MyRound>().mine).toMatchObject({ answers, days })
    const seen = (await current()).json<RoundWithSubmissions>().submissions
    expect(seen).toMatchObject([{ employeeId: 101, answers, days }])
  })

  it('sent again before the last day: replaces what was sent', async () => {
    await sendAvailability({ answers, days })
    await sendAvailability({ answers: [answers[0]] })
    const seen = (await current()).json<RoundWithSubmissions>().submissions
    expect(seen).toHaveLength(1)
    expect(seen[0]).toMatchObject({ answers: [answers[0]], days: [], note: null })
  })

  it('a day with nothing to say is not kept, and the days are in date order', async () => {
    const sent = await sendAvailability({
      answers,
      days: [
        { date: '2027-01-04', hours: ['08:00-12:00'] },
        { date: '2027-01-03', hours: [], double: false },
        { date: '2027-01-02', double: true },
      ],
    })
    expect(sent.json<Submission>().days).toEqual([
      { date: '2027-01-02', double: true },
      { date: '2027-01-04', hours: ['08:00-12:00'] },
    ])
  })

  it('each employee apart', async () => {
    const avi = await employee('102', 102)
    await sendAvailability({ answers })
    await sendAvailability({ answers: [answers[1]] }, avi)
    expect((await mine(avi)).json<MyRound>().mine?.answers).toEqual([answers[1]])
    expect((await current()).json<RoundWithSubmissions>().submissions.map((s) => s.employeeId)).toEqual([101, 102])
  })

  it.each([
    ['a shift that is not in the round', { answers: [{ shift: '0105-M', type: 'available' }] }],
    ['a shift answered twice', { answers: [answers[0], { ...answers[0], type: 'available' }] }],
    ['a type that is not one', { answers: [{ shift: '0103-M', type: 'maybe' }] }],
    ['unavailable, which is a shift left empty', { answers: [{ shift: '0103-M', type: 'unavailable' }] }],
    ['a field more', { answers: [{ ...answers[0], time: '07:00-15:00' }] }],
    ['a day after the period', { answers, days: [{ date: '2027-02-01', double: true }] }],
    ['a day before the period', { answers, days: [{ date: '2026-12-31', double: true }] }],
    ['a day twice', { answers, days: [days[0], days[0]] }],
    ['hours that are not hours', { answers, days: [{ date: '2027-01-03', hours: ['12:00-24:00'] }] }],
    ['the same hours twice', { answers, days: [{ date: '2027-01-03', hours: ['12:00-15:00', '12:00-15:00'] }] }],
    ['more than 4 hours in a day', { answers, days: [{ date: '2027-01-03', hours: fiveHours }] }],
    ['a note for a day, which is no more', { answers, days: [{ date: '2027-01-03', note: 'x' }] }],
  ])('refuses %s', async (_name, bad) => {
    expect((await sendAvailability(bad)).statusCode).toBe(400)
  })

  it('a note of 500 characters at most', async () => {
    expect((await sendAvailability({ answers, note: 'א'.repeat(500) })).statusCode).toBe(200)
    expect((await sendAvailability({ answers, note: 'א'.repeat(501) })).statusCode).toBe(400)
  })

  it('a day inside the period that does not exist', async () => {
    await close()
    await open({ ...january, period: { start: '2027-01-01', end: '2027-03-31' } })
    expect((await sendAvailability({ answers, days: [{ date: '2027-02-30', double: true }] })).statusCode).toBe(400)
  })

  it('closed by the manager: nothing more is sent', async () => {
    expect((await close()).statusCode).toBe(204)
    expect((await mine()).json<MyRound>().round?.open).toBe(false)
    expect((await sendAvailability({ answers })).json<ApiError>().error).toBe('roundClosed')
  })

  it('after its last day: closed, even if nobody closed it', async () => {
    vi.setSystemTime(new Date('2026-12-20T23:59:00'))
    expect((await sendAvailability({ answers })).statusCode).toBe(200)
    vi.setSystemTime(new Date('2026-12-21T00:01:00'))
    expect((await sendAvailability({ answers })).json<ApiError>().error).toBe('roundClosed')
    // A new round may open: the one whose day passed is closed by it
    expect((await open({ ...january, deadline: '2026-12-25' })).statusCode).toBe(201)
  })

  it('the owner, who is no employee of the problem, sends nothing: 403', async () => {
    expect((await sendAvailability({ answers }, owner)).statusCode).toBe(403)
  })

  it('another business sees nothing of it', async () => {
    await sendAvailability({ answers })
    const bakery = await signUp(app, { businessCode: 'bakery', email: 'baker@example.com' })
    expect((await current(bakery)).statusCode).toBe(404)
    const theirs = await employee('101', 101, bakery)
    expect((await mine(theirs)).json<MyRound>()).toEqual({ round: null, mine: null })
  })
})
