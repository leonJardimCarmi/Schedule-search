// For the tests: an app whose passwords hash fast, and a signed-in owner.
import type { RegisterRequest } from '@schedule-search/shared'
import type { FastifyInstance, LightMyRequestResponse } from 'fastify'
import { buildApp, type AppOptions } from '../../app.ts'
import type { ScryptCost } from '../password.ts'

/** Far less work than the real cost (SCRYPT_COST), so a test signs up in a millisecond */
export const FAST_SCRYPT: ScryptCost = { N: 2 ** 10, r: 8, p: 1 }

export const OWNER: RegisterRequest = {
  businessName: 'Cafe',
  businessCode: 'cafe-tlv',
  displayName: 'Dana',
  email: 'dana@example.com',
  password: 'a long enough password',
}

export function testApp(options: AppOptions = {}): FastifyInstance {
  return buildApp({ scryptCost: FAST_SCRYPT, ...options })
}

/** The Cookie header that sends back the session a response set */
export function sessionCookie(response: LightMyRequestResponse): string {
  const session = response.cookies.find((cookie) => cookie.name === 'session')
  if (!session) throw new Error(`no session cookie (${response.statusCode}: ${response.body})`)
  return `session=${session.value}`
}

/** Registers a business, and returns its owner's Cookie header */
export async function signUp(app: FastifyInstance, request: Partial<RegisterRequest> = {}): Promise<string> {
  const response = await app.inject({ method: 'POST', url: '/api/auth/register', payload: { ...OWNER, ...request } })
  if (response.statusCode !== 201) throw new Error(`sign up failed (${response.statusCode}: ${response.body})`)
  return sessionCookie(response)
}
