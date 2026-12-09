// Signing up, in and out (A22). The messages are in shared/src/api.ts.
//
//   POST /api/auth/register   a new business and its owner      -> 201 Me, signed in
//   POST /api/auth/login      an owner or a manager signs in    -> Me, signed in
//   POST /api/auth/logout     ends this session                 -> 204
//   GET  /api/me              who is signed in                  -> Me
import type { ApiError, LoginRequest, Me, RegisterRequest } from '@schedule-search/shared'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { DatabaseSync } from 'node:sqlite'
import { findByEmail, registerBusiness } from './accounts.ts'
import { clearSessionCookie, SESSION_COOKIE, setSessionCookie, type CookieOptions } from './guard.ts'
import { createLimiter, type AttemptLimiter } from './limiter.ts'
import {
  hashPassword,
  MAX_PASSWORD_LENGTH,
  passwordProblem,
  SCRYPT_COST,
  verifyAgainstNothing,
  verifyPassword,
  type ScryptCost,
} from './password.ts'
import { createSession, deleteSession, findSession } from './sessions.ts'

export interface AuthRoutesOptions {
  cookies: CookieOptions
  /** How much work a password hash takes; only the tests make it smaller */
  scryptCost?: ScryptCost
}

const MINUTE = 60 * 1000
/** Wrong passwords for one email: 10 in 15 minutes, then wait */
const PER_EMAIL = { max: 10, windowMs: 15 * MINUTE }
/** From one address, for all emails together. Higher: many employees can share one network. */
const PER_ADDRESS = { max: 100, windowMs: 15 * MINUTE }
/** New businesses from one address: 10 an hour */
const REGISTER_PER_ADDRESS = { max: 10, windowMs: 60 * MINUTE }

export const BUSINESS_CODE = /^[a-z0-9-]{3,32}$/
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MAX_NAME = 100

// The shape of the requests. The rules for each field are checked in the
// handlers, so each wrong field gets an answer that names it.
const text = (maxLength: number) => ({ type: 'string', maxLength })
const registerBody = {
  type: 'object',
  additionalProperties: false,
  required: ['businessName', 'businessCode', 'displayName', 'email', 'password'],
  properties: {
    businessName: text(MAX_NAME * 2),
    businessCode: text(64),
    displayName: text(MAX_NAME * 2),
    email: text(254),
    password: text(MAX_PASSWORD_LENGTH * 4),
  },
}
const loginBody = {
  type: 'object',
  additionalProperties: false,
  required: ['email', 'password'],
  properties: { email: text(254), password: text(MAX_PASSWORD_LENGTH * 4) },
}

const send = (reply: FastifyReply, status: number, body: ApiError) => reply.code(status).send(body)
const invalid = (reply: FastifyReply, field: keyof RegisterRequest, message: string) =>
  send(reply, 400, { error: 'invalidField', field, message })

function tooMany(reply: FastifyReply, seconds: number) {
  reply.header('retry-after', String(seconds))
  return send(reply, 429, {
    error: 'tooManyAttempts',
    message: `too many attempts: try again in ${seconds} seconds`,
    retryAfterSeconds: seconds,
  })
}

/** Me, without what only the server needs */
const toMe = ({ person, business, role }: Me): Me => ({ person, business, role })

export function authRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
  { cookies, scryptCost = SCRYPT_COST }: AuthRoutesOptions,
) {
  const perEmail: AttemptLimiter = createLimiter(PER_EMAIL)
  const perAddress: AttemptLimiter = createLimiter(PER_ADDRESS)
  const registrations: AttemptLimiter = createLimiter(REGISTER_PER_ADDRESS)

  /** Signs the person in to the business: a new session, its cookie, and who they are */
  function signIn(reply: FastifyReply, personId: number, businessId: number): Me {
    const now = new Date()
    const token = createSession(db, personId, businessId, now)
    setSessionCookie(reply, token, cookies)
    return toMe(findSession(db, token, now)!)
  }

  app.post<{ Body: RegisterRequest }>(
    '/api/auth/register',
    { schema: { body: registerBody } },
    async (request, reply) => {
      const now = Date.now()
      const wait = registrations.waitSeconds(request.ip, now)
      if (wait > 0) return tooMany(reply, wait)
      registrations.count(request.ip, now)

      const businessName = request.body.businessName.trim()
      const businessCode = request.body.businessCode.trim().toLowerCase()
      const displayName = request.body.displayName.trim()
      const email = request.body.email.trim()
      const { password } = request.body
      if (!businessName || businessName.length > MAX_NAME)
        return invalid(reply, 'businessName', 'a name of 1 to 100 characters')
      if (!BUSINESS_CODE.test(businessCode)) return invalid(reply, 'businessCode', 'a-z, 0-9 and "-", 3 to 32 of them')
      if (!displayName || displayName.length > MAX_NAME)
        return invalid(reply, 'displayName', 'a name of 1 to 100 characters')
      if (!EMAIL.test(email)) return invalid(reply, 'email', 'not an email address')
      const problem = passwordProblem(password, email)
      if (problem)
        return send(reply, 400, {
          error: 'weakPassword',
          message: `the password is ${problem}`,
          passwordProblem: problem,
        })

      const passwordHash = await hashPassword(password, scryptCost)
      const registered = registerBusiness(
        db,
        { businessName, businessCode, displayName, email, passwordHash },
        new Date(),
      )
      if (!registered.ok) {
        return registered.taken === 'email'
          ? send(reply, 409, { error: 'emailTaken', message: 'there is already an account with this email' })
          : send(reply, 409, { error: 'businessCodeTaken', message: 'another business has this code' })
      }
      request.log.info({ business: registered.businessId }, 'a new business')
      return reply.code(201).send(signIn(reply, registered.personId, registered.businessId))
    },
  )

  app.post<{ Body: LoginRequest }>('/api/auth/login', { schema: { body: loginBody } }, async (request, reply) => {
    const now = Date.now()
    const email = request.body.email.trim()
    const emailKey = email.toLowerCase()
    const wait = Math.max(perEmail.waitSeconds(emailKey, now), perAddress.waitSeconds(request.ip, now))
    if (wait > 0) return tooMany(reply, wait)

    const person = findByEmail(db, email)
    const right = person
      ? await verifyPassword(request.body.password, person.passwordHash)
      : (await verifyAgainstNothing(request.body.password, scryptCost), false)
    if (!person || !right) {
      perEmail.count(emailKey, now)
      perAddress.count(request.ip, now)
      // The same answer whether the email or the password is wrong, so it
      // cannot be used to find out who has an account.
      return send(reply, 401, { error: 'wrongSignIn', message: 'the email or the password is wrong' })
    }
    perEmail.clear(emailKey)
    return signIn(reply, person.personId, person.businessId)
  })

  app.post('/api/auth/logout', async (request: FastifyRequest, reply) => {
    const token = request.cookies[SESSION_COOKIE]
    if (token) deleteSession(db, token)
    clearSessionCookie(reply, cookies)
    return reply.code(204).send()
  })

  app.get('/api/me', async (request) => toMe(request.auth!))
}
