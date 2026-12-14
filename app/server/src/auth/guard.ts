// Who is asking (A22). Every request to /api finds its session from the
// cookie; without one, only the addresses for signing in are open. A request
// that changes something must come from the app's own page.
import cookie from '@fastify/cookie'
import type { ApiError } from '@schedule-search/shared'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { DatabaseSync } from 'node:sqlite'
import { findSession, SESSION_DAYS, type SignedIn } from './sessions.ts'

declare module 'fastify' {
  interface FastifyRequest {
    /** Who is signed in, or null (only on the open addresses) */
    auth: SignedIn | null
  }
}

export const SESSION_COOKIE = 'session'

/** What is open without signing in: health, signing in and up, and an invitation's page (6.5) */
const OPEN = new Set([
  '/api/health',
  '/api/auth/register',
  '/api/auth/login',
  '/api/auth/logout',
  // An employee's sign-in, and their first one with the code (6.6)
  '/api/auth/employee-login',
  '/api/auth/activate',
  // "Forgot my password" (6.8)
  '/api/auth/forgot',
  '/api/auth/reset',
])
const OPEN_PREFIXES = ['/api/invites/', '/api/auth/reset/']
const isOpen = (path: string) => OPEN.has(path) || OPEN_PREFIXES.some((prefix) => path.startsWith(prefix))
/** Requests that only read, and so cannot be used to change something from another site */
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

export interface CookieOptions {
  /** Send the cookie only over HTTPS. On once the server is on the internet (COOKIE_SECURE=1). */
  secure: boolean
}

/**
 * The session's cookie. httpOnly: the page's JavaScript cannot read it, so a
 * script that got into a page cannot steal it. SameSite=Lax: another site's
 * form or script does not send it along.
 */
export function setSessionCookie(reply: FastifyReply, token: string, { secure }: CookieOptions) {
  reply.setCookie(SESSION_COOKIE, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure,
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  })
}

export function clearSessionCookie(reply: FastifyReply, { secure }: CookieOptions) {
  reply.clearCookie(SESSION_COOKIE, { path: '/', httpOnly: true, sameSite: 'lax', secure })
}

const send = (reply: FastifyReply, status: number, body: ApiError) => reply.code(status).send(body)

/**
 * A browser says which site a request comes from (Origin). One that changes
 * something must come from this server's own address; a request with no
 * Origin is not from a page in a browser (a test, or curl).
 */
function fromThisSite(request: FastifyRequest): boolean {
  const origin = request.headers.origin
  if (origin === undefined) return true
  try {
    return new URL(origin).host === request.headers.host
  } catch {
    return false
  }
}

export function authGuard(app: FastifyInstance, db: DatabaseSync, cookies: CookieOptions) {
  app.register(cookie)
  app.decorateRequest('auth', null)

  app.addHook('onRequest', async (request, reply) => {
    const path = request.url.split('?')[0]
    if (!path.startsWith('/api/')) return

    if (!SAFE_METHODS.has(request.method) && !fromThisSite(request)) {
      return send(reply, 403, {
        error: 'badOrigin',
        message: 'a request that changes something must come from this site',
      })
    }

    const token = request.cookies[SESSION_COOKIE]
    const signedIn = token ? findSession(db, token, new Date()) : null
    if (signedIn) {
      request.auth = signedIn
      // 30 days from now, also in the browser
      if (signedIn.extended) setSessionCookie(reply, token!, cookies)
    } else if (token) {
      clearSessionCookie(reply, cookies)
    }

    if (!signedIn && !isOpen(path)) {
      return send(reply, 401, { error: 'notSignedIn', message: 'sign in first' })
    }
  })
}

/**
 * For the routes of managing: searches, checks, the problem (A22). Owners and
 * managers only. Used as preValidation, so a role that may not ask is told so
 * before anything in the request is looked at.
 */
export async function managersOnly(request: FastifyRequest, reply: FastifyReply) {
  const role = request.auth?.role
  if (role !== 'owner' && role !== 'manager') {
    return send(reply, 403, { error: 'notAllowed', message: 'only an owner or a manager may do this' })
  }
}

/** The owner's routes: managers and settings of the business (A22). The owner only. */
export async function ownerOnly(request: FastifyRequest, reply: FastifyReply) {
  if (request.auth?.role !== 'owner') {
    return send(reply, 403, { error: 'notAllowed', message: 'only the owner may do this' })
  }
}
