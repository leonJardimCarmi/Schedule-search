import type { ApiError, InviteCreated, InviteInfo, Me, Team } from '@schedule-search/shared'
import type { FastifyInstance } from 'fastify'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { OWNER, sessionCookie, signUp, testApp } from '../auth/test/signUp.ts'
import { openDatabase } from '../db/database.ts'

let db: DatabaseSync
let app: FastifyInstance
/** The owner of the café */
let owner: string
beforeEach(async () => {
  db = openDatabase(':memory:')
  app = testApp({ db })
  owner = await signUp(app)
})
afterEach(async () => {
  vi.useRealTimers()
  await app.close()
  db.close()
})

const as = (cookie: string) => ({ cookie })
const team = (cookie = owner) => app.inject({ method: 'GET', url: '/api/team', headers: as(cookie) })
const invite = (email: string, cookie = owner) =>
  app.inject({ method: 'POST', url: '/api/team/invites', payload: { email }, headers: as(cookie) })
const tokenOf = (created: InviteCreated) => created.path.replace('/join/', '')
const info = (token: string) => app.inject({ method: 'GET', url: `/api/invites/${token}` })
const accept = (token: string, payload: object) =>
  app.inject({ method: 'POST', url: `/api/invites/${token}/accept`, payload })

/** Invites Avi, and he joins with a new account: returns his Cookie header */
async function aviJoins(): Promise<string> {
  const created = (await invite('avi@example.com')).json<InviteCreated>()
  const joined = await accept(tokenOf(created), { displayName: 'Avi', password: 'avi has a long password' })
  expect(joined.statusCode).toBe(200)
  return sessionCookie(joined)
}

describe('inviting a manager', () => {
  it('gives a link once, which says the business and the email', async () => {
    const response = await invite(' avi@example.com ')
    expect(response.statusCode).toBe(201)
    const created = response.json<InviteCreated>()
    expect(created.path).toMatch(/^\/join\/[A-Za-z0-9_-]{43}$/)
    expect(created.invite).toMatchObject({ email: 'avi@example.com', role: 'manager' })

    const shown = (await info(tokenOf(created))).json<InviteInfo>()
    expect(shown).toEqual({ businessName: 'Cafe', email: 'avi@example.com', role: 'manager', hasAccount: false })
  })

  it('keeps only the hash of the link', async () => {
    const created = (await invite('avi@example.com')).json<InviteCreated>()
    const stored = String(db.prepare('SELECT token_hash FROM invites').get()?.token_hash)
    expect(stored).not.toContain(tokenOf(created))
    expect(stored).toMatch(/^[0-9a-f]{64}$/)
  })

  it('is listed on the team, until it is used', async () => {
    await invite('avi@example.com')
    expect((await team()).json<Team>().invites.map((i) => i.email)).toEqual(['avi@example.com'])
  })

  it('inviting the same email again: only the newest link works', async () => {
    const first = (await invite('avi@example.com')).json<InviteCreated>()
    const second = (await invite('Avi@Example.com')).json<InviteCreated>()
    expect((await info(tokenOf(first))).statusCode).toBe(404)
    expect((await info(tokenOf(second))).statusCode).toBe(200)
    expect((await team()).json<Team>().invites).toHaveLength(1)
  })

  it('someone already in the business is not invited: 409', async () => {
    const response = await invite('DANA@example.com')
    expect(response.statusCode).toBe(409)
    expect(response.json<ApiError>().error).toBe('alreadyMember')
  })

  it('not an email: 400, and which field', async () => {
    expect((await invite('avi')).json<ApiError>()).toMatchObject({ error: 'invalidField', field: 'email' })
  })
})

describe('joining by the link', () => {
  it('a new account: chooses a name and a password, joins as a manager, signed in', async () => {
    const created = (await invite('avi@example.com')).json<InviteCreated>()
    const response = await accept(tokenOf(created), { displayName: ' Avi ', password: 'avi has a long password' })
    expect(response.json<Me>()).toMatchObject({
      person: { displayName: 'Avi', email: 'avi@example.com' },
      business: { code: 'cafe-tlv' },
      role: 'manager',
    })
    expect((await app.inject({ method: 'GET', url: '/api/me', headers: as(sessionCookie(response)) })).statusCode).toBe(
      200,
    )
    // The owner never saw the password: only a hash of it is kept
    const stored = String(
      db.prepare("SELECT password_hash FROM people WHERE email = 'avi@example.com'").get()?.password_hash,
    )
    expect(stored).toMatch(/^scrypt\$/)
  })

  it('works once', async () => {
    const created = (await invite('avi@example.com')).json<InviteCreated>()
    await accept(tokenOf(created), { displayName: 'Avi', password: 'avi has a long password' })
    const again = await accept(tokenOf(created), { displayName: 'Eve', password: 'eve has a long password' })
    expect(again.statusCode).toBe(404)
    expect(again.json<ApiError>().error).toBe('noInvite')
  })

  it('ends after 7 days', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-08T10:00:00Z'), toFake: ['Date'] })
    const created = (await invite('avi@example.com')).json<InviteCreated>()
    vi.setSystemTime(new Date('2026-12-15T09:59:00Z'))
    expect((await info(tokenOf(created))).statusCode).toBe(200)
    vi.setSystemTime(new Date('2026-12-15T10:01:00Z'))
    expect((await info(tokenOf(created))).statusCode).toBe(404)
  })

  it('a weak password, or no name: refused, and the link still works', async () => {
    const token = tokenOf((await invite('avi@example.com')).json<InviteCreated>())
    expect((await accept(token, { displayName: 'Avi', password: '12345678' })).json<ApiError>().passwordProblem).toBe(
      'common',
    )
    expect((await accept(token, { password: 'avi has a long password' })).json<ApiError>().field).toBe('displayName')
    expect((await info(token)).statusCode).toBe(200)
  })

  it('an email that has an account: joins with its own password, as the same person', async () => {
    // Dana owns the café, and is invited to manage a bakery
    const bakeryOwner = await signUp(app, {
      businessCode: 'bakery',
      businessName: 'Bakery',
      email: 'baker@example.com',
    })
    const created = (await invite('dana@example.com', bakeryOwner)).json<InviteCreated>()
    expect((await info(tokenOf(created))).json<InviteInfo>().hasAccount).toBe(true)

    const wrong = await accept(tokenOf(created), { password: 'not her password' })
    expect(wrong.statusCode).toBe(401)
    const joined = await accept(tokenOf(created), { password: OWNER.password })
    expect(joined.json<Me>()).toMatchObject({ person: { id: 1 }, business: { code: 'bakery' }, role: 'manager' })
    expect(db.prepare("SELECT count(*) AS n FROM people WHERE email = 'dana@example.com'").get()?.n).toBe(1)
  })

  it('10 wrong passwords for an account: waits', async () => {
    const bakeryOwner = await signUp(app, { businessCode: 'bakery', email: 'baker@example.com' })
    const token = tokenOf((await invite('dana@example.com', bakeryOwner)).json<InviteCreated>())
    for (let i = 0; i < 10; i++) await accept(token, { password: `wrong ${i}` })
    expect((await accept(token, { password: OWNER.password })).statusCode).toBe(429)
  })

  it('a token that is not one: 404, and a token not in the right form: 400', async () => {
    expect((await info('A'.repeat(43))).statusCode).toBe(404)
    expect((await info('short')).statusCode).toBe(400)
  })
})

describe('the team, and who may change it', () => {
  it('lists the owner first, then the managers', async () => {
    await aviJoins()
    const members = (await team()).json<Team>().members
    expect(members.map((m) => [m.displayName, m.role])).toEqual([
      ['Dana', 'owner'],
      ['Avi', 'manager'],
    ])
  })

  it('a manager sees the team, but may not invite, cancel or remove', async () => {
    const avi = await aviJoins()
    expect((await team(avi)).statusCode).toBe(200)
    expect((await invite('eve@example.com', avi)).statusCode).toBe(403)
    const pending = (await invite('eve@example.com')).json<InviteCreated>().invite
    expect(
      (await app.inject({ method: 'DELETE', url: `/api/team/invites/${pending.id}`, headers: as(avi) })).statusCode,
    ).toBe(403)
    expect((await app.inject({ method: 'DELETE', url: '/api/team/members/1', headers: as(avi) })).statusCode).toBe(403)
  })

  it('the owner cancels an invitation: its link stops working', async () => {
    const created = (await invite('avi@example.com')).json<InviteCreated>()
    const cancel = await app.inject({
      method: 'DELETE',
      url: `/api/team/invites/${created.invite.id}`,
      headers: as(owner),
    })
    expect(cancel.statusCode).toBe(204)
    expect((await info(tokenOf(created))).statusCode).toBe(404)
  })

  it('the owner removes a manager: out of the team, and signed out of this business at once', async () => {
    const avi = await aviJoins()
    const aviId = (await team()).json<Team>().members[1].personId
    const removed = await app.inject({ method: 'DELETE', url: `/api/team/members/${aviId}`, headers: as(owner) })
    expect(removed.statusCode).toBe(204)
    expect((await app.inject({ method: 'GET', url: '/api/me', headers: as(avi) })).statusCode).toBe(401)
    expect((await team()).json<Team>().members).toHaveLength(1)
  })

  it('a manager removed and invited again: the old sign-in does not come back', async () => {
    const oldCookie = await aviJoins()
    const aviId = (await team()).json<Team>().members[1].personId
    await app.inject({ method: 'DELETE', url: `/api/team/members/${aviId}`, headers: as(owner) })
    // Invited again: his account went with him (he was in no other business), so he joins anew
    const created = (await invite('avi@example.com')).json<InviteCreated>()
    expect((await info(tokenOf(created))).json<InviteInfo>().hasAccount).toBe(false)
    const again = await accept(tokenOf(created), { displayName: 'Avi', password: 'avi has a long password' })
    expect(again.statusCode).toBe(200)
    expect((await app.inject({ method: 'GET', url: '/api/me', headers: as(oldCookie) })).statusCode).toBe(401)
  })

  it('the owner stays: 403', async () => {
    const response = await app.inject({ method: 'DELETE', url: '/api/team/members/1', headers: as(owner) })
    expect(response.statusCode).toBe(403)
  })

  it('another business: sees nothing of this team, and cannot touch it', async () => {
    await aviJoins()
    const pending = (await invite('eve@example.com')).json<InviteCreated>().invite
    const other = await signUp(app, { businessCode: 'bakery', email: 'baker@example.com' })
    const theirs = (await team(other)).json<Team>()
    expect(theirs.members.map((m) => m.displayName)).toEqual(['Dana'])
    expect(theirs.invites).toEqual([])
    // An owner of another business cannot cancel this one's invitation, or remove its manager
    expect(
      (await app.inject({ method: 'DELETE', url: `/api/team/invites/${pending.id}`, headers: as(other) })).statusCode,
    ).toBe(404)
    expect((await app.inject({ method: 'DELETE', url: '/api/team/members/2', headers: as(other) })).statusCode).toBe(
      404,
    )
    expect((await team()).json<Team>().members).toHaveLength(2)
  })
})
