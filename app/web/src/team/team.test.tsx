// The team page and joining by an invitation (step 6.5), against a fake server
import type { Team } from '@schedule-search/shared'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { fakeServer } from '../test/fakeServer.ts'
import { renderApp, TEST_ME } from '../test/render.tsx'

const TOKEN = 'A'.repeat(43)
/** Not an employee: no username or number, and active */
const person = { username: null, employeeId: null, status: 'active' as const }
const team: Team = {
  members: [
    { personId: 1, displayName: 'Dana', email: 'dana@example.com', role: 'owner', ...person },
    { personId: 2, displayName: 'Avi', email: 'avi@example.com', role: 'manager', ...person },
  ],
  invites: [
    {
      id: 7,
      email: 'eve@example.com',
      role: 'manager',
      createdAt: '2026-12-08T10:00:00Z',
      expiresAt: '2026-12-15T10:00:00Z',
    },
  ],
}
const asManager = {
  status: 'signedIn' as const,
  me: { ...TEST_ME, person: { ...TEST_ME.person, id: 2 }, role: 'manager' as const },
}

describe('the team page', () => {
  it('is in the header, and lists the people and the invitations', async () => {
    const server = fakeServer()
    server.answer('GET /api/team', { status: 200, body: team })
    const user = userEvent.setup()
    renderApp('/')
    await user.click(await screen.findByRole('link', { name: 'צוות' }))

    const people = await screen.findByRole('table', { name: 'מי בעסק' })
    expect(
      within(people)
        .getAllByRole('row')
        .map((row) => row.textContent),
    ).toEqual(['שםמיילתפקיד', 'Dana (את/ה)dana@example.comבעלים', 'Aviavi@example.comמנהלהסר'])
    expect(screen.getByRole('table', { name: 'הזמנות' })).toHaveTextContent('eve@example.com')
  })

  it('the owner invites a manager, and gets the link to copy, shown once', async () => {
    const server = fakeServer()
    server.answer('GET /api/team', { status: 200, body: team })
    server.answer('POST /api/team/invites', {
      status: 201,
      body: { invite: { ...team.invites[0], id: 8, email: 'ron@example.com' }, path: `/join/${TOKEN}` },
    })
    const user = userEvent.setup()
    renderApp('/team')
    await user.type(await screen.findByLabelText('המייל של המנהל'), 'ron@example.com')
    await user.click(screen.getByRole('button', { name: 'הזמן' }))

    expect(await screen.findByLabelText('קישור ההזמנה')).toHaveValue(`${window.location.origin}/join/${TOKEN}`)
    expect(server.requests).toContainEqual({ request: 'POST /api/team/invites', body: { email: 'ron@example.com' } })
    expect(screen.getByLabelText('המייל של המנהל')).toHaveValue('')
  })

  it('someone already in the business: said next to the email', async () => {
    const server = fakeServer()
    server.answer('GET /api/team', { status: 200, body: team })
    server.answer('POST /api/team/invites', { status: 409, body: { error: 'alreadyMember', message: '' } })
    const user = userEvent.setup()
    renderApp('/team')
    const email = await screen.findByLabelText('המייל של המנהל')
    await user.type(email, 'avi@example.com')
    await user.click(screen.getByRole('button', { name: 'הזמן' }))
    await waitFor(() => expect(email).toHaveAccessibleDescription('מי שיש לו את המייל הזה כבר בעסק'))
  })

  it('the owner removes a manager only after saying yes', async () => {
    const server = fakeServer()
    server.answer('GET /api/team', { status: 200, body: team })
    server.answer('DELETE /api/team/members/2', { status: 204 })
    const user = userEvent.setup()
    renderApp('/team')
    await user.click(await screen.findByRole('button', { name: 'הסר את Avi' }))
    expect(server.requests.map((r) => r.request)).not.toContain('DELETE /api/team/members/2')
    await user.click(screen.getByRole('button', { name: 'כן, להסיר' }))
    await waitFor(() => expect(server.requests.map((r) => r.request)).toContain('DELETE /api/team/members/2'))
  })

  it('the owner cancels an invitation', async () => {
    const server = fakeServer()
    server.answer('GET /api/team', { status: 200, body: team })
    server.answer('DELETE /api/team/invites/7', { status: 204 })
    const user = userEvent.setup()
    renderApp('/team')
    await user.click(await screen.findByRole('button', { name: 'בטל את ההזמנה של eve@example.com' }))
    await waitFor(() => expect(server.requests.map((r) => r.request)).toContain('DELETE /api/team/invites/7'))
  })

  it('a manager sees the team, and nothing to change it', async () => {
    const server = fakeServer()
    server.answer('GET /api/team', { status: 200, body: team })
    renderApp('/team', { auth: asManager })
    await screen.findByRole('table', { name: 'מי בעסק' })
    expect(screen.getByText('רק הבעלים של העסק מזמין מנהלים ומסיר אותם.')).toBeInTheDocument()
    expect(screen.queryByLabelText('המייל של המנהל')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /הסר|בטל/ })).not.toBeInTheDocument()
  })
})

describe('joining by an invitation', () => {
  const info = { businessName: 'Cafe', email: 'ron@example.com', role: 'manager', hasAccount: false }

  it('a new account: a name and a password, then into the app as a manager', async () => {
    const server = fakeServer()
    server.answer(`GET /api/invites/${TOKEN}`, { status: 200, body: info })
    server.answer(`POST /api/invites/${TOKEN}/accept`, { status: 200, body: { ...TEST_ME, role: 'manager' } })
    const user = userEvent.setup()
    const { router } = renderApp(`/join/${TOKEN}`, { auth: { status: 'signedOut' } })

    expect(await screen.findByRole('heading', { name: 'הצטרפות לCafe' })).toBeInTheDocument()
    expect(screen.getByText(/הוזמנת להיות מנהל ב/)).toHaveTextContent('ron@example.com')
    await user.type(screen.getByLabelText(/השם שלך/), 'Ron')
    await user.type(screen.getByLabelText(/^סיסמה/), 'ron has a long password')
    await user.click(screen.getByRole('button', { name: 'הצטרפות' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(server.requests).toContainEqual({
      request: `POST /api/invites/${TOKEN}/accept`,
      body: { displayName: 'Ron', password: 'ron has a long password' },
    })
  })

  it('an email that has an account: only its password, and a wrong one is said', async () => {
    const server = fakeServer()
    server.answer(`GET /api/invites/${TOKEN}`, { status: 200, body: { ...info, hasAccount: true } })
    server.answer(`POST /api/invites/${TOKEN}/accept`, { status: 401, body: { error: 'wrongSignIn', message: '' } })
    const user = userEvent.setup()
    renderApp(`/join/${TOKEN}`, { auth: { status: 'signedOut' } })

    const password = await screen.findByLabelText(/הסיסמה שלך/)
    expect(screen.queryByLabelText(/השם שלך/)).not.toBeInTheDocument()
    await user.type(password, 'not it')
    await user.click(screen.getByRole('button', { name: 'הצטרפות' }))
    await waitFor(() => expect(password).toHaveAccessibleDescription('הסיסמה שגויה'))
    expect(server.requests).toContainEqual({
      request: `POST /api/invites/${TOKEN}/accept`,
      body: { password: 'not it' },
    })
  })

  it('works when someone is signed in, too: a manager of one business invited to another', async () => {
    const server = fakeServer()
    server.answer(`GET /api/invites/${TOKEN}`, { status: 200, body: info })
    const { router } = renderApp(`/join/${TOKEN}`)
    expect(await screen.findByRole('heading', { name: 'הצטרפות לCafe' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(`/join/${TOKEN}`)
  })

  it('a link that does not work: said, with what to do', async () => {
    const server = fakeServer()
    server.answer(`GET /api/invites/${TOKEN}`, { status: 404, body: { error: 'noInvite', message: '' } })
    renderApp(`/join/${TOKEN}`, { auth: { status: 'signedOut' } })
    expect(await screen.findByRole('heading', { name: 'ההזמנה לא תקפה' })).toBeInTheDocument()
    expect(screen.getByText(/לבקש מהבעלים של העסק קישור חדש/)).toBeInTheDocument()
  })

  it('a weak password: said next to it', async () => {
    const server = fakeServer()
    server.answer(`GET /api/invites/${TOKEN}`, { status: 200, body: info })
    server.answer(`POST /api/invites/${TOKEN}/accept`, {
      status: 400,
      body: { error: 'weakPassword', message: '', passwordProblem: 'tooShort' },
    })
    const user = userEvent.setup()
    renderApp(`/join/${TOKEN}`, { auth: { status: 'signedOut' } })
    await user.type(await screen.findByLabelText(/השם שלך/), 'Ron')
    const password = screen.getByLabelText(/^סיסמה/)
    await user.type(password, 'short')
    await user.click(screen.getByRole('button', { name: 'הצטרפות' }))
    await waitFor(() => expect(password).toHaveAccessibleDescription(/הסיסמה צריכה להיות באורך 8 תווים לפחות/))
  })
})
