// The people of a business, and inviting managers (A22, step 6.5). The
// messages are in shared/src/api.ts.
//
//   GET    /api/team                    who is in it, and who is invited   (owner and managers)
//   POST   /api/team/invites            { email } -> 201 InviteCreated      (owner)
//   DELETE /api/team/invites/:id        cancels an invitation -> 204       (owner)
//   DELETE /api/team/members/:personId  takes someone out -> 204           (owner; managers: employees)
//   GET    /api/invites/:token          what the invitation is             (open)
//   POST   /api/invites/:token/accept   joins, signed in -> Me             (open)
import type {
  AcceptInviteRequest,
  ApiError,
  InviteCreated,
  InviteInfo,
  InviteRequest,
  Me,
  Team,
} from '@schedule-search/shared'
import type { FastifyInstance, FastifyReply } from 'fastify'
import type { DatabaseSync } from 'node:sqlite'
import { managersOnly, ownerOnly, setSessionCookie, type CookieOptions } from '../auth/guard.ts'
import { createLimiter } from '../auth/limiter.ts'
import {
  hashPassword,
  MAX_PASSWORD_LENGTH,
  passwordProblem,
  SCRYPT_COST,
  verifyPassword,
  type ScryptCost,
} from '../auth/password.ts'
import { EMAIL } from '../auth/routes.ts'
import { createSession, findSession } from '../auth/sessions.ts'
import {
  acceptInvite,
  cancelInvite,
  createInvite,
  findInvite,
  listInvites,
  listMembers,
  removeMember,
} from './store.ts'

export interface TeamRoutesOptions {
  cookies: CookieOptions
  scryptCost?: ScryptCost
}

const send = (reply: FastifyReply, status: number, body: ApiError) => reply.code(status).send(body)
const noInvite = (reply: FastifyReply) =>
  send(reply, 404, { error: 'noInvite', message: 'no such invitation: used, ended or cancelled' })

const idParam = (name: string) => ({
  type: 'object',
  required: [name],
  properties: { [name]: { type: 'string', pattern: '^[0-9]{1,9}$' } },
})
// The token is 32 random bytes in base64url: 43 characters
const tokenParam = {
  type: 'object',
  required: ['token'],
  properties: { token: { type: 'string', pattern: '^[A-Za-z0-9_-]{43}$' } },
}
const inviteBody = {
  type: 'object',
  additionalProperties: false,
  required: ['email'],
  properties: { email: { type: 'string', maxLength: 254 } },
}
const acceptBody = {
  type: 'object',
  additionalProperties: false,
  required: ['password'],
  properties: {
    displayName: { type: 'string', maxLength: 200 },
    password: { type: 'string', maxLength: MAX_PASSWORD_LENGTH * 4 },
  },
}

export function teamRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
  { cookies, scryptCost = SCRYPT_COST }: TeamRoutesOptions,
) {
  // Joining with an account's password is signing in: the same limit on wrong ones
  const wrongPasswords = createLimiter({ max: 10, windowMs: 15 * 60 * 1000 })

  app.get('/api/team', { preValidation: managersOnly }, async (request) => {
    const businessId = request.auth!.business.id
    const team: Team = { members: listMembers(db, businessId), invites: listInvites(db, businessId, new Date()) }
    return team
  })

  app.post<{ Body: InviteRequest }>(
    '/api/team/invites',
    { preValidation: ownerOnly, schema: { body: inviteBody } },
    async (request, reply) => {
      const email = request.body.email.trim()
      if (!EMAIL.test(email))
        return send(reply, 400, { error: 'invalidField', field: 'email', message: 'not an email address' })
      const { auth } = request
      const invited = createInvite(db, {
        businessId: auth!.business.id,
        email,
        invitedBy: auth!.person.id,
        now: new Date(),
      })
      if (!invited.ok) {
        return send(reply, 409, {
          error: 'alreadyMember',
          message: 'the person with this email is in the business already',
        })
      }
      const body: InviteCreated = { invite: invited.invite, path: `/join/${invited.token}` }
      return reply.code(201).send(body)
    },
  )

  app.delete<{ Params: { id: string } }>(
    '/api/team/invites/:id',
    { preValidation: ownerOnly, schema: { params: idParam('id') } },
    async (request, reply) => {
      if (!cancelInvite(db, request.auth!.business.id, Number(request.params.id))) return noInvite(reply)
      return reply.code(204).send()
    },
  )

  app.delete<{ Params: { personId: string } }>(
    '/api/team/members/:personId',
    { preValidation: managersOnly, schema: { params: idParam('personId') } },
    async (request, reply) => {
      const { auth } = request
      const removed = removeMember(db, auth!.business.id, Number(request.params.personId), auth!.role)
      if (removed.ok) return reply.code(204).send()
      switch (removed.reason) {
        case 'owner':
          return send(reply, 403, { error: 'notAllowed', message: 'the owner stays in the business' })
        case 'notAllowed':
          return send(reply, 403, { error: 'notAllowed', message: 'only the owner may remove a manager' })
        case 'notMember':
          return send(reply, 404, { error: 'notMember', message: 'no such person in this business' })
      }
    },
  )

  app.get<{ Params: { token: string } }>(
    '/api/invites/:token',
    { schema: { params: tokenParam } },
    async (request, reply) => {
      const invite = findInvite(db, request.params.token, new Date())
      if (!invite) return noInvite(reply)
      const body: InviteInfo = {
        businessName: invite.businessName,
        email: invite.email,
        role: invite.role,
        hasAccount: invite.person?.passwordHash != null,
      }
      return body
    },
  )

  app.post<{ Params: { token: string }; Body: AcceptInviteRequest }>(
    '/api/invites/:token/accept',
    { schema: { params: tokenParam, body: acceptBody } },
    async (request, reply) => {
      const invite = findInvite(db, request.params.token, new Date())
      if (!invite) return noInvite(reply)
      const { password } = request.body

      let newPerson: { displayName: string; passwordHash: string } | null = null
      if (invite.person?.passwordHash) {
        // An account with this email: its own password, so the invitation is not a way into someone's account
        const key = invite.email.toLowerCase()
        const now = Date.now()
        const wait = wrongPasswords.waitSeconds(key, now)
        if (wait > 0) {
          reply.header('retry-after', String(wait))
          return send(reply, 429, { error: 'tooManyAttempts', message: 'too many attempts', retryAfterSeconds: wait })
        }
        if (!(await verifyPassword(password, invite.person.passwordHash))) {
          wrongPasswords.count(key, now)
          return send(reply, 401, { error: 'wrongSignIn', message: 'the password is wrong' })
        }
        wrongPasswords.clear(key)
      } else {
        const displayName = request.body.displayName?.trim() ?? ''
        if (!displayName || displayName.length > 100) {
          return send(reply, 400, {
            error: 'invalidField',
            field: 'displayName',
            message: 'a name of 1 to 100 characters',
          })
        }
        const problem = passwordProblem(password, invite.email)
        if (problem)
          return send(reply, 400, {
            error: 'weakPassword',
            message: `the password is ${problem}`,
            passwordProblem: problem,
          })
        newPerson = { displayName, passwordHash: await hashPassword(password, scryptCost) }
      }

      const now = new Date()
      const personId = acceptInvite(db, invite, newPerson, now)
      request.log.info({ business: invite.businessId, person: personId }, 'an invitation was accepted')
      const token = createSession(db, personId, invite.businessId, now)
      setSessionCookie(reply, token, cookies)
      const { person, business, role } = findSession(db, token, now)!
      const body: Me = { person, business, role }
      return body
    },
  )
}
