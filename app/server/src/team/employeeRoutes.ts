// Employees (A22, step 6.6). The messages are in shared/src/api.ts.
//
//   POST /api/team/employees                   { username, employeeId } -> 201 EmployeeCode  (owner and managers)
//   POST /api/team/employees/:personId/reset   a new code; the password is cleared          (owner and managers)
//   POST /api/auth/activate                    the first sign-in: code, password, name -> Me (open)
//   POST /api/auth/employee-login              business code, username, password -> Me      (open)
//   GET  /api/my/shifts                        the employee's shifts in the schedule in use
import type {
  ActivateRequest,
  ApiError,
  CreateEmployeeRequest,
  EmployeeCode,
  EmployeeLoginRequest,
  Me,
} from '@schedule-search/shared'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { DatabaseSync } from 'node:sqlite'
import { managersOnly, setSessionCookie, type CookieOptions } from '../auth/guard.ts'
import { createLimiter } from '../auth/limiter.ts'
import {
  hashPassword,
  MAX_PASSWORD_LENGTH,
  passwordProblem,
  SCRYPT_COST,
  verifyAgainstNothing,
  verifyPassword,
  type ScryptCost,
} from '../auth/password.ts'
import { createSession, findSession } from '../auth/sessions.ts'
import { readDocument } from '../documents/store.ts'
import { activateEmployee, codeMatches, createEmployee, findEmployee, resetEmployee, USERNAME } from './employees.ts'
import { myShifts } from './myShifts.ts'

export interface EmployeeRoutesOptions {
  cookies: CookieOptions
  scryptCost?: ScryptCost
}

const send = (reply: FastifyReply, status: number, body: ApiError) => reply.code(status).send(body)
const text = (maxLength: number) => ({ type: 'string', maxLength })
const strictObject = (required: string[], properties: Record<string, object>) => ({
  type: 'object',
  additionalProperties: false,
  required,
  properties,
})

const createBody = strictObject(['username', 'employeeId'], {
  username: text(64),
  employeeId: { type: 'integer', minimum: 1, maximum: 999_999_999 },
})
const personParam = {
  type: 'object',
  required: ['personId'],
  properties: { personId: { type: 'string', pattern: '^[0-9]{1,9}$' } },
}
const loginBody = strictObject(['businessCode', 'username', 'password'], {
  businessCode: text(64),
  username: text(64),
  password: text(MAX_PASSWORD_LENGTH * 4),
})
const activateBody = strictObject(['businessCode', 'username', 'code', 'displayName', 'password'], {
  businessCode: text(64),
  username: text(64),
  code: text(16),
  displayName: text(200),
  password: text(MAX_PASSWORD_LENGTH * 4),
})

export function employeeRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
  { cookies, scryptCost = SCRYPT_COST }: EmployeeRoutesOptions,
) {
  // Wrong passwords and wrong codes, per employee: a code of 6 digits cannot be guessed in 10 tries
  const wrong = createLimiter({ max: 10, windowMs: 15 * 60 * 1000 })
  const keyOf = (businessCode: string, username: string) =>
    `${businessCode.trim().toLowerCase()}:${username.trim().toLowerCase()}`

  function tooMany(reply: FastifyReply, seconds: number) {
    reply.header('retry-after', String(seconds))
    return send(reply, 429, { error: 'tooManyAttempts', message: 'too many attempts', retryAfterSeconds: seconds })
  }

  function signIn(reply: FastifyReply, personId: number, businessId: number): Me {
    const now = new Date()
    const token = createSession(db, personId, businessId, now)
    setSessionCookie(reply, token, cookies)
    const { person, business, role } = findSession(db, token, now)!
    return { person, business, role }
  }

  app.post<{ Body: CreateEmployeeRequest }>(
    '/api/team/employees',
    { preValidation: managersOnly, schema: { body: createBody } },
    async (request, reply) => {
      const username = request.body.username.trim()
      if (!USERNAME.test(username)) {
        return send(reply, 400, {
          error: 'invalidField',
          field: 'username',
          message: 'letters, digits, . _ -, up to 32',
        })
      }
      const made = createEmployee(db, {
        businessId: request.auth!.business.id,
        username,
        employeeId: request.body.employeeId,
        now: new Date(),
      })
      if (!made.ok) {
        return made.taken === 'username'
          ? send(reply, 409, { error: 'usernameTaken', message: 'another account in the business has this username' })
          : send(reply, 409, { error: 'employeeHasAccount', message: 'this employee has an account already' })
      }
      const body: EmployeeCode = { personId: made.personId, code: made.code, expiresAt: made.expiresAt }
      return reply.code(201).send(body)
    },
  )

  app.post<{ Params: { personId: string } }>(
    '/api/team/employees/:personId/reset',
    { preValidation: managersOnly, schema: { params: personParam } },
    async (request, reply) => {
      const personId = Number(request.params.personId)
      const code = resetEmployee(db, request.auth!.business.id, personId, new Date())
      if (!code) return send(reply, 404, { error: 'notMember', message: 'no such employee in this business' })
      const body: EmployeeCode = { personId, ...code }
      return body
    },
  )

  app.post<{ Body: ActivateRequest }>(
    '/api/auth/activate',
    { schema: { body: activateBody } },
    async (request, reply) => {
      const { businessCode, username, code, password } = request.body
      const key = keyOf(businessCode, username)
      const now = Date.now()
      const wait = wrong.waitSeconds(key, now)
      if (wait > 0) return tooMany(reply, wait)

      const employee = findEmployee(db, businessCode.trim().toLowerCase(), username.trim(), new Date())
      if (!employee || !codeMatches(employee, code)) {
        wrong.count(key, now)
        return send(reply, 401, {
          error: 'wrongSignIn',
          message: 'the business code, the username or the code is wrong',
        })
      }
      const displayName = request.body.displayName.trim()
      if (!displayName || displayName.length > 100) {
        return send(reply, 400, {
          error: 'invalidField',
          field: 'displayName',
          message: 'a name of 1 to 100 characters',
        })
      }
      const problem = passwordProblem(password, username)
      if (problem)
        return send(reply, 400, {
          error: 'weakPassword',
          message: `the password is ${problem}`,
          passwordProblem: problem,
        })

      wrong.clear(key)
      activateEmployee(db, employee, { displayName, passwordHash: await hashPassword(password, scryptCost) })
      return signIn(reply, employee.personId, employee.businessId)
    },
  )

  app.post<{ Body: EmployeeLoginRequest }>(
    '/api/auth/employee-login',
    { schema: { body: loginBody } },
    async (request, reply) => {
      const { businessCode, username, password } = request.body
      const key = keyOf(businessCode, username)
      const now = Date.now()
      const wait = wrong.waitSeconds(key, now)
      if (wait > 0) return tooMany(reply, wait)

      const employee = findEmployee(db, businessCode.trim().toLowerCase(), username.trim(), new Date())
      const right = employee?.passwordHash
        ? await verifyPassword(password, employee.passwordHash)
        : (await verifyAgainstNothing(password, scryptCost), false)
      if (!employee || !right) {
        wrong.count(key, now)
        return send(reply, 401, {
          error: 'wrongSignIn',
          message: 'the business code, the username or the password is wrong',
        })
      }
      wrong.clear(key)
      return signIn(reply, employee.personId, employee.businessId)
    },
  )

  app.get('/api/my/shifts', async (request: FastifyRequest, reply) => {
    const { auth } = request
    const row = db
      .prepare('SELECT employee_id FROM memberships WHERE business_id = ? AND person_id = ?')
      .get(auth!.business.id, auth!.person.id)
    if (row?.employee_id == null) {
      return send(reply, 404, { error: 'notMember', message: 'this account is not an employee of the problem' })
    }
    const inUse = readDocument(db, auth!.business.id, 'inUse')?.content as Parameters<typeof myShifts>[0] | undefined
    return myShifts(inUse ?? null, Number(row.employee_id))
  })
}
