import { readFileSync } from 'node:fs'
import type { ApiError, EmployeeCode, Me, MyShifts, Team } from '@schedule-search/shared'
import type { FastifyInstance } from 'fastify'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sessionCookie, signUp, testApp } from '../auth/test/signUp.ts'
import { openDatabase } from '../db/database.ts'
import { formatCode } from './employees.ts'

const weekResult: unknown = JSON.parse(
  readFileSync(new URL('../../../../contract/examples/example_week.result.json', import.meta.url), 'utf8'),
)

let db: DatabaseSync
let app: FastifyInstance
let owner: string
beforeEach(async () => {
  db = openDatabase(':memory:')
  app = testApp({ db })
  owner = await signUp(app) // the café, code cafe-tlv
})
afterEach(async () => {
  vi.useRealTimers()
  await app.close()
  db.close()
})

const post = (url: string, payload: object, cookie?: string) =>
  app.inject({ method: 'POST', url, payload, headers: cookie ? { cookie } : {} })
const make = (username: string, employeeId: number, cookie = owner) =>
  post('/api/team/employees', { username, employeeId }, cookie)
const activate = (username: string, code: string, extra: object = {}) =>
  post('/api/auth/activate', {
    businessCode: 'cafe-tlv',
    username,
    code,
    displayName: 'Yossi',
    password: 'yossi has a long password',
    ...extra,
  })
const login = (username: string, password: string, businessCode = 'cafe-tlv') =>
  post('/api/auth/employee-login', { businessCode, username, password })
const team = async () =>
  (await app.inject({ method: 'GET', url: '/api/team', headers: { cookie: owner } })).json<Team>()

/** Yossi, employee 101: made, and activated. Returns his Cookie header. */
async function yossiActive(): Promise<string> {
  const { code } = (await make('101', 101)).json<EmployeeCode>()
  return sessionCookie(await activate('101', code))
}

describe('a manager makes an account for an employee', () => {
  it('gets a code of 6 digits, shown once; the employee waits to activate it', async () => {
    const response = await make('101', 101)
    expect(response.statusCode).toBe(201)
    const made = response.json<EmployeeCode>()
    expect(made.code).toMatch(/^\d{6}$/)
    expect(new Date(made.expiresAt).getTime() - Date.now()).toBeGreaterThan(71 * 60 * 60 * 1000)

    const yossi = (await team()).members.find((m) => m.username === '101')
    expect(yossi).toMatchObject({ role: 'employee', employeeId: 101, status: 'pending', email: null })
    expect(String(db.prepare('SELECT code_hash FROM activation_codes').get()?.code_hash)).not.toContain(made.code)
  })

  it('a code is always six digits, also a small number', () => {
    expect(formatCode(42)).toBe('000042')
    expect(formatCode(999_999)).toBe('999999')
  })

  it('a username is unique in the business, in any letter case; an employee has one account', async () => {
    await make('yossi.c', 101)
    expect((await make('YOSSI.C', 102)).json<ApiError>().error).toBe('usernameTaken')
    expect((await make('other', 101)).json<ApiError>().error).toBe('employeeHasAccount')
  })

  it('the same username in another business is fine', async () => {
    await make('101', 101)
    const bakery = await signUp(app, { businessCode: 'bakery', email: 'baker@example.com' })
    expect((await make('101', 101, bakery)).statusCode).toBe(201)
  })

  it('a username with a space, or nothing: refused', async () => {
    expect((await make('yossi cohen', 101)).json<ApiError>()).toMatchObject({
      error: 'invalidField',
      field: 'username',
    })
    expect((await make('  ', 101)).statusCode).toBe(400)
    expect((await make('יוסי', 101)).statusCode).toBe(201) // Hebrew letters are letters
  })
})

describe('the first sign-in, with the code', () => {
  it('chooses a password and a name, and is signed in as an employee', async () => {
    const { code } = (await make('101', 101)).json<EmployeeCode>()
    const response = await activate('101', `${code.slice(0, 3)}-${code.slice(3)}`, { displayName: ' Yossi ' })
    expect(response.json<Me>()).toMatchObject({ person: { displayName: 'Yossi', email: null }, role: 'employee' })
    expect((await team()).members.find((m) => m.username === '101')?.status).toBe('active')
  })

  it('a code works once', async () => {
    const { code } = (await make('101', 101)).json<EmployeeCode>()
    await activate('101', code)
    expect((await activate('101', code, { password: 'someone else long password' })).statusCode).toBe(401)
  })

  it('a code ends after 72 hours', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-08T10:00:00Z'), toFake: ['Date'] })
    const { code } = (await make('101', 101)).json<EmployeeCode>()
    vi.setSystemTime(new Date('2026-12-11T10:01:00Z'))
    expect((await activate('101', code)).statusCode).toBe(401)
  })

  it('a wrong code, a wrong username and a wrong business: the same answer', async () => {
    const { code } = (await make('101', 101)).json<EmployeeCode>()
    const wrongCode = await activate('101', code === '000000' ? '111111' : '000000')
    const wrongName = await activate('102', code)
    const wrongBusiness = await post('/api/auth/activate', {
      businessCode: 'bakery',
      username: '101',
      code,
      displayName: 'Y',
      password: 'yossi has a long password',
    })
    for (const response of [wrongCode, wrongName, wrongBusiness]) expect(response.statusCode).toBe(401)
    expect(wrongCode.json()).toEqual(wrongName.json())
  })

  it('10 wrong codes: waits, even with the right one', async () => {
    const { code } = (await make('101', 101)).json<EmployeeCode>()
    const wrongOne = code === '000000' ? '111111' : '000000'
    for (let i = 0; i < 10; i++) await activate('101', wrongOne)
    expect((await activate('101', code)).statusCode).toBe(429)
  })

  it('a weak password: refused, and the code still works', async () => {
    const { code } = (await make('101', 101)).json<EmployeeCode>()
    expect((await activate('101', code, { password: '12345678' })).json<ApiError>().passwordProblem).toBe('common')
    expect((await activate('101', code)).statusCode).toBe(200)
  })
})

describe('signing in as an employee', () => {
  it('with the business code, the username and the password, in any letter case', async () => {
    await yossiActive()
    const response = await login('101', 'yossi has a long password', ' CAFE-TLV ')
    expect(response.json<Me>().role).toBe('employee')
  })

  it('before activating, there is no password to sign in with', async () => {
    await make('101', 101)
    expect((await login('101', '')).statusCode).toBe(401)
  })

  it('a wrong password: 401; ten: waits', async () => {
    await yossiActive()
    for (let i = 0; i < 10; i++) expect((await login('101', `wrong ${i}`)).statusCode).toBe(401)
    expect((await login('101', 'yossi has a long password')).statusCode).toBe(429)
  })

  it('an owner cannot sign in this way', async () => {
    expect((await login('Dana', 'a long enough password')).statusCode).toBe(401)
  })

  it('an employee may not reach the work of the business, or the team', async () => {
    const yossi = await yossiActive()
    for (const url of ['/api/documents/draft', '/api/team', '/api/runs/current']) {
      expect((await app.inject({ method: 'GET', url, headers: { cookie: yossi } })).statusCode, url).toBe(403)
    }
    expect((await make('102', 102, yossi)).statusCode).toBe(403)
  })
})

describe('a forgotten password', () => {
  it('the manager resets it: a new code, the old password and sign-ins end', async () => {
    const yossi = await yossiActive()
    const personId = (await team()).members.find((m) => m.username === '101')!.personId
    const reset = await post(`/api/team/employees/${personId}/reset`, {}, owner)
    const { code } = reset.json<EmployeeCode>()
    expect(code).toMatch(/^\d{6}$/)

    expect((await app.inject({ method: 'GET', url: '/api/me', headers: { cookie: yossi } })).statusCode).toBe(401)
    expect((await login('101', 'yossi has a long password')).statusCode).toBe(401)
    expect((await team()).members.find((m) => m.username === '101')?.status).toBe('pending')
    expect((await activate('101', code, { password: 'a new long password' })).statusCode).toBe(200)
  })

  it('only an employee of this business can be reset', async () => {
    expect((await post('/api/team/employees/1/reset', {}, owner)).statusCode).toBe(404) // the owner herself
  })
})

describe('removing an employee', () => {
  it('a manager may: the account is gone, and the username is free again', async () => {
    const yossi = await yossiActive()
    const personId = (await team()).members.find((m) => m.username === '101')!.personId
    const removed = await app.inject({
      method: 'DELETE',
      url: `/api/team/members/${personId}`,
      headers: { cookie: owner },
    })
    expect(removed.statusCode).toBe(204)
    expect((await app.inject({ method: 'GET', url: '/api/me', headers: { cookie: yossi } })).statusCode).toBe(401)
    expect(db.prepare('SELECT count(*) AS n FROM people').get()?.n).toBe(1)
    expect((await make('101', 101)).statusCode).toBe(201)
  })
})

describe('who removes whom', () => {
  it('a manager removes an employee, but not another manager', async () => {
    // Two managers, Avi and Eve, by invitation
    const join = async (email: string, name: string) => {
      const created = await post('/api/team/invites', { email }, owner)
      const token = created.json<{ path: string }>().path.replace('/join/', '')
      return sessionCookie(
        await post(`/api/invites/${token}/accept`, { displayName: name, password: `${name} has a long password` }),
      )
    }
    const avi = await join('avi@example.com', 'Avi')
    await join('eve@example.com', 'Eve')
    const { personId: yossiId } = (await make('101', 101, avi)).json<EmployeeCode>()
    const eveId = (await team()).members.find((m) => m.displayName === 'Eve')!.personId

    const del = (personId: number) =>
      app.inject({ method: 'DELETE', url: `/api/team/members/${personId}`, headers: { cookie: avi } })
    expect((await del(eveId)).statusCode).toBe(403)
    expect((await del(yossiId)).statusCode).toBe(204)
  })
})

describe('my shifts', () => {
  async function useWeek(chosenRank: number | null = null) {
    const content = { fileName: 'example_week.json · 13:42', result: weekResult, chosenRank }
    await app.inject({
      method: 'PUT',
      url: '/api/documents/inUse',
      payload: { content, version: 0 },
      headers: { cookie: owner },
    })
  }

  it('before the business uses a schedule: none', async () => {
    const yossi = await yossiActive()
    const mine = (
      await app.inject({ method: 'GET', url: '/api/my/shifts', headers: { cookie: yossi } })
    ).json<MyShifts>()
    expect(mine).toEqual({ schedule: null, inProblem: false, shifts: [], summary: null })
  })

  it('the shifts of the employee in the schedule in use, in order of time', async () => {
    await useWeek()
    const yossi = await yossiActive()
    const mine = (
      await app.inject({ method: 'GET', url: '/api/my/shifts', headers: { cookie: yossi } })
    ).json<MyShifts>()
    expect(mine.schedule).toMatchObject({ fileName: 'example_week.json · 13:42', rank: 1 })
    expect(mine.inProblem).toBe(true)

    // What the engine wrote: the shifts of schedule 1 that have employee 101
    const result = weekResult as {
      schedules: { rank: number; shifts: { shift: string; staff: { employee: number }[] }[] }[]
    }
    const expected = result.schedules[0].shifts
      .filter((s) => s.staff.some((p) => p.employee === 101))
      .map((s) => s.shift)
    expect(mine.shifts.map((s) => s.shift).sort()).toEqual(expected.sort())
    expect(mine.shifts.length).toBeGreaterThan(0)
    const keys = mine.shifts.map((s) => s.date + s.time)
    expect(keys).toEqual([...keys].sort())
  })

  /** What the engine wrote for employee 101 in a schedule of the week's result (D41) */
  function engineNumbers(rank: number) {
    const result = weekResult as unknown as {
      layout: { weeks: { start: string; end: string }[] }
      schedules: {
        rank: number
        employees: { employee: number; shifts: string[]; minutes: number }[]
        weeks: { perEmployee: { employee: number; shifts: number }[] }[]
      }[]
    }
    const schedule = result.schedules.find((s) => s.rank === rank)!
    const engine = schedule.employees.find((e) => e.employee === 101)!
    return {
      shifts: engine.shifts.length,
      minutes: engine.minutes,
      weeks: result.layout.weeks.map((w, i) => ({
        start: w.start,
        end: w.end,
        shifts: schedule.weeks[i].perEmployee.find((e) => e.employee === 101)?.shifts ?? 0,
      })),
    }
  }

  it("the employee's numbers, as the engine wrote them", async () => {
    await useWeek()
    const yossi = await yossiActive()
    const mine = (
      await app.inject({ method: 'GET', url: '/api/my/shifts', headers: { cookie: yossi } })
    ).json<MyShifts>()
    expect(mine.summary).toEqual(engineNumbers(1))
    expect(mine.summary?.shifts).toBe(mine.shifts.length)
    expect(mine.summary?.minutes).toBeGreaterThan(0)
  })

  it('follows the schedule the manager chose, numbers too', async () => {
    // In schedule 3, employee 101 has one shift, and two in schedule 1
    await useWeek(3)
    const yossi = await yossiActive()
    const mine = (
      await app.inject({ method: 'GET', url: '/api/my/shifts', headers: { cookie: yossi } })
    ).json<MyShifts>()
    expect(mine.schedule?.rank).toBe(3)
    expect(mine.summary).toEqual(engineNumbers(3))
    expect(mine.summary?.shifts).toBe(1)
  })

  it('an employee not in the problem: said so, with no shifts', async () => {
    await useWeek()
    const { code } = (await make('999', 999)).json<EmployeeCode>()
    const cookie = sessionCookie(await activate('999', code))
    const mine = (await app.inject({ method: 'GET', url: '/api/my/shifts', headers: { cookie } })).json<MyShifts>()
    expect(mine).toMatchObject({ inProblem: false, shifts: [], summary: null })
  })
})
