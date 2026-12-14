// "Forgot my password" (step 6.8, OWASP's Forgot Password Cheat Sheet). The
// messages are in shared/src/api.ts.
//
//   POST /api/auth/forgot          { email } -> 202, always the same
//   GET  /api/auth/reset/:token    whose link it is -> ResetInfo, or 404 noReset
//   POST /api/auth/reset           { token, password } -> 204; every sign-in of the person ends
//
// Employees have no email: their manager gives them a new code (6.6).
import type { ApiError, ForgotRequest, ResetInfo, ResetRequest } from '@schedule-search/shared'
import type { FastifyInstance, FastifyReply } from 'fastify'
import type { DatabaseSync } from 'node:sqlite'
import type { Mailer } from '../mail/mailer.ts'
import { createLimiter } from './limiter.ts'
import { hashPassword, MAX_PASSWORD_LENGTH, passwordProblem, SCRYPT_COST, type ScryptCost } from './password.ts'
import { createReset, findReset, personWithEmail, RESET_MINUTES, useReset } from './resets.ts'

export interface ResetRoutesOptions {
  mailer: Mailer
  /**
   * The site's address, for the link. Never taken from the request's Host,
   * which whoever sends the request chooses: a false one would put a link to
   * their own site, with the token, in someone else's email (Host header injection).
   */
  appUrl: string
  scryptCost?: ScryptCost
}

const HOUR = 60 * 60 * 1000
const send = (reply: FastifyReply, status: number, body: ApiError) => reply.code(status).send(body)
const TOKEN = '^[A-Za-z0-9_-]{43}$'

const forgotBody = {
  type: 'object',
  additionalProperties: false,
  required: ['email'],
  properties: { email: { type: 'string', maxLength: 254 } },
}
const resetBody = {
  type: 'object',
  additionalProperties: false,
  required: ['token', 'password'],
  properties: {
    token: { type: 'string', pattern: TOKEN },
    password: { type: 'string', maxLength: MAX_PASSWORD_LENGTH * 4 },
  },
}
const tokenParam = { type: 'object', required: ['token'], properties: { token: { type: 'string', pattern: TOKEN } } }

export function emailText(displayName: string, email: string, link: string): string {
  return [
    `שלום ${displayName},`,
    '',
    `ביקשת לבחור סיסמה חדשה לחשבון שלך בסידור המשמרות (${email}).`,
    `הקישור עובד פעם אחת, ובתוקף ${RESET_MINUTES === 60 ? 'שעה' : `${RESET_MINUTES} דקות`}:`,
    link,
    '',
    'אם לא ביקשת, אפשר להתעלם מהמייל הזה: הסיסמה שלך לא השתנתה.',
  ].join('\n')
}

export function resetRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
  { mailer, appUrl, scryptCost = SCRYPT_COST }: ResetRoutesOptions,
) {
  // Not to flood someone's inbox: 3 links an hour for an email, 20 from an address
  const perEmail = createLimiter({ max: 3, windowMs: HOUR })
  const perAddress = createLimiter({ max: 20, windowMs: HOUR })

  app.post<{ Body: ForgotRequest }>('/api/auth/forgot', { schema: { body: forgotBody } }, async (request, reply) => {
    const email = request.body.email.trim()
    const key = email.toLowerCase()
    const now = Date.now()
    // The same answer in every case: it never tells whether the email has an account
    const answer = () => reply.code(202).send()
    if (perEmail.waitSeconds(key, now) > 0 || perAddress.waitSeconds(request.ip, now) > 0) return answer()
    perEmail.count(key, now)
    perAddress.count(request.ip, now)

    const person = personWithEmail(db, email)
    if (person) {
      const token = createReset(db, person.personId, new Date())
      const link = `${appUrl}/reset/${token}`
      // Not waited for: a slow mail server would tell, by the time of the answer, that the email has an account
      mailer
        .send({
          to: person.email,
          subject: 'בחירת סיסמה חדשה לסידור המשמרות',
          text: emailText(person.displayName, person.email, link),
        })
        .catch((error: unknown) => request.log.error(error, 'the email to choose a password was not sent'))
    }
    return answer()
  })

  app.get<{ Params: { token: string } }>(
    '/api/auth/reset/:token',
    { schema: { params: tokenParam } },
    async (request, reply) => {
      const person = findReset(db, request.params.token, new Date())
      if (!person) return send(reply, 404, { error: 'noReset', message: 'no such link: used, ended or replaced' })
      const body: ResetInfo = { email: person.email }
      return body
    },
  )

  app.post<{ Body: ResetRequest }>('/api/auth/reset', { schema: { body: resetBody } }, async (request, reply) => {
    const person = findReset(db, request.body.token, new Date())
    if (!person) return send(reply, 404, { error: 'noReset', message: 'no such link: used, ended or replaced' })
    const problem = passwordProblem(request.body.password, person.email)
    if (problem)
      return send(reply, 400, {
        error: 'weakPassword',
        message: `the password is ${problem}`,
        passwordProblem: problem,
      })
    useReset(db, person.personId, await hashPassword(request.body.password, scryptCost))
    request.log.info({ person: person.personId }, 'a new password was chosen by email')
    // Not signed in here (OWASP): the person signs in with the new password
    return reply.code(204).send()
  })
}
