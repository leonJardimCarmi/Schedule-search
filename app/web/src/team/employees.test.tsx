// Employees in the site (step 6.6): their accounts in the team page, signing
// in as one, the first sign-in with the code, and the employee's own app.
import type { MyShifts, Team, TeamMember } from '@schedule-search/shared'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { AuthState } from '../auth/authContext.ts'
import { newDraft } from '../problem/draft.ts'
import { fakeServer } from '../test/fakeServer.ts'
import { renderApp, TEST_ME } from '../test/render.tsx'

const draft = {
  draft: {
    ...newDraft(new Date(2026, 11, 3)),
    employees: [
      { id: 101, name: 'Yossi', roles: ['cashier'] },
      { id: 102, name: 'Avi', roles: ['barista'] },
    ],
  },
  fileName: null,
}
const owner: TeamMember = {
  personId: 1,
  displayName: 'Dana',
  email: 'dana@example.com',
  role: 'owner',
  username: null,
  employeeId: null,
  status: 'active',
}
const yossi: TeamMember = {
  personId: 5,
  displayName: 'Yossi C',
  email: null,
  role: 'employee',
  username: '101',
  employeeId: 101,
  status: 'active',
}
const team: Team = { members: [owner, yossi], invites: [] }
const code = { personId: 6, code: '482917', expiresAt: '2026-12-12T10:00:00Z' }
const asEmployee = {
  status: 'signedIn' as const,
  me: { ...TEST_ME, person: { ...TEST_ME.person, displayName: 'Yossi C' }, role: 'employee' as const },
}

function openTeam(server = fakeServer(), auth?: AuthState) {
  server.answer('GET /api/team', { status: 200, body: team })
  return { server, user: userEvent.setup(), ...renderApp('/team', { documents: { draft }, ...(auth && { auth }) }) }
}

describe('employees in the team page', () => {
  it('lists the employees of the problem, with their accounts; the managers table has no employees', async () => {
    openTeam()
    const employees = await screen.findByRole('table', { name: 'עובדים' })
    const rows = within(employees).getAllByRole('row').slice(1)
    expect(rows[0]).toHaveTextContent('101Yossicashierפעיל · 101')
    expect(rows[1]).toHaveTextContent('102Avibarista')
    expect(within(rows[1]).getByRole('button', { name: 'צור כניסה ל־Avi' })).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'מי בעסק' })).not.toHaveTextContent('Yossi')
  })

  it('makes an account, its username the number to start with, and shows what to send', async () => {
    const server = fakeServer()
    server.answer('POST /api/team/employees', { status: 201, body: code })
    const { user } = openTeam(server)
    await user.click(await screen.findByRole('button', { name: 'צור כניסה ל־Avi' }))
    expect(screen.getByLabelText(/שם משתמש ל־Avi/)).toHaveValue('102')
    await user.click(screen.getByRole('button', { name: 'צור' }))

    expect(server.requests).toContainEqual({
      request: 'POST /api/team/employees',
      body: { username: '102', employeeId: 102 },
    })
    const message = (await screen.findByLabelText('ההודעה לעובד')) as HTMLTextAreaElement
    expect(message.value).toContain('/activate\nקוד העסק: cafe-tlv\nשם משתמש: 102\nקוד: 482-917')
  })

  it('a manager makes accounts too, for an employee of any role', async () => {
    const server = fakeServer()
    server.answer('POST /api/team/employees', { status: 201, body: code })
    const manager = { status: 'signedIn' as const, me: { ...TEST_ME, role: 'manager' as const } }
    const { user } = openTeam(server, manager)
    await user.click(await screen.findByRole('button', { name: 'צור כניסה ל־Avi' }))
    await user.click(screen.getByRole('button', { name: 'צור' }))
    expect(await screen.findByLabelText('ההודעה לעובד')).toBeInTheDocument()
  })

  it('a username another account has: said next to it', async () => {
    const server = fakeServer()
    server.answer('POST /api/team/employees', { status: 409, body: { error: 'usernameTaken', message: '' } })
    const { user } = openTeam(server)
    await user.click(await screen.findByRole('button', { name: 'צור כניסה ל־Avi' }))
    await user.click(screen.getByRole('button', { name: 'צור' }))
    await waitFor(() =>
      expect(screen.getByLabelText(/שם משתמש ל־Avi/)).toHaveAccessibleDescription(/כבר יש בעסק חשבון עם שם המשתמש הזה/),
    )
  })

  it('a forgotten password: a new code, to send again', async () => {
    const server = fakeServer()
    server.answer('POST /api/team/employees/5/reset', { status: 200, body: { ...code, personId: 5 } })
    const { user } = openTeam(server)
    await user.click(await screen.findByRole('button', { name: 'קוד חדש ל־Yossi' }))
    const message = (await screen.findByLabelText('ההודעה לעובד')) as HTMLTextAreaElement
    expect(message.value).toContain('שם משתמש: 101')
  })

  it('an account is removed only after saying yes', async () => {
    const server = fakeServer()
    server.answer('DELETE /api/team/members/5', { status: 204 })
    const { user } = openTeam(server)
    await user.click(await screen.findByRole('button', { name: 'הסר את הכניסה של Yossi' }))
    expect(server.requests.map((r) => r.request)).not.toContain('DELETE /api/team/members/5')
    await user.click(screen.getByRole('button', { name: 'כן, להסיר' }))
    await waitFor(() => expect(server.requests.map((r) => r.request)).toContain('DELETE /api/team/members/5'))
  })

  it('an account of an employee no longer in the problem is still listed, to remove', async () => {
    const server = fakeServer()
    const gone: TeamMember = { ...yossi, personId: 9, displayName: 'Ruth', username: 'ruth', employeeId: 150 }
    server.answer('GET /api/team', { status: 200, body: { members: [owner, gone], invites: [] } })
    renderApp('/team', { documents: { draft } })
    const employees = await screen.findByRole('table', { name: 'עובדים' })
    expect(employees).toHaveTextContent('150Ruthלא בבעיה הנוכחית')
  })
})

describe('signing in as an employee', () => {
  it('with the business code, the username and the password; the code is remembered', async () => {
    const server = fakeServer()
    server.answer('GET /api/me', { status: 401, body: { error: 'notSignedIn', message: '' } })
    server.answer('POST /api/auth/employee-login', { status: 200, body: asEmployee.me })
    server.answer('GET /api/my/shifts', { status: 200, body: { schedule: null, inProblem: false, shifts: [] } })
    const user = userEvent.setup()
    const first = renderApp('/', { auth: null })
    await user.click(await screen.findByRole('radio', { name: 'עובד' }))
    await user.type(screen.getByLabelText(/קוד העסק/), 'cafe-tlv')
    await user.type(screen.getByLabelText(/שם משתמש/), '101')
    await user.type(screen.getByLabelText(/סיסמה/), 'yossi has a long password')
    await user.click(screen.getByRole('button', { name: 'כניסה' }))

    expect(await screen.findByRole('heading', { name: 'המשמרות שלי' })).toBeInTheDocument()
    expect(server.requests).toContainEqual({
      request: 'POST /api/auth/employee-login',
      body: { businessCode: 'cafe-tlv', username: '101', password: 'yossi has a long password' },
    })
    first.unmount()

    // The phone opens on the employee's form, with the code filled in
    renderApp('/login', { auth: { status: 'signedOut' } })
    expect(await screen.findByLabelText(/קוד העסק/)).toHaveValue('cafe-tlv')
  })

  it('the code typed as the password: said so, and on to the first sign-in with everything filled in', async () => {
    const server = fakeServer()
    server.answer('POST /api/auth/employee-login', { status: 401, body: { error: 'wrongSignIn', message: '' } })
    const user = userEvent.setup()
    const { router } = renderApp('/login', { auth: { status: 'signedOut' } })
    await user.click(await screen.findByRole('radio', { name: 'עובד' }))
    await user.type(screen.getByLabelText(/קוד העסק/), 'cafe-tlv')
    await user.type(screen.getByLabelText(/שם משתמש/), '102')
    await user.type(screen.getByLabelText(/סיסמה/), '628-578')
    await user.click(screen.getByRole('button', { name: 'כניסה' }))

    await user.click(await screen.findByRole('button', { name: 'לכניסה עם קוד' }))
    expect(router.state.location.pathname).toBe('/activate')
    expect(await screen.findByLabelText(/קוד העסק/)).toHaveValue('cafe-tlv')
    expect(screen.getByLabelText(/שם משתמש/)).toHaveValue('102')
    expect(screen.getByLabelText(/הקוד מהמנהל/)).toHaveValue('628-578')
  })

  it('a wrong password that is not a code: only that it is wrong', async () => {
    const server = fakeServer()
    server.answer('POST /api/auth/employee-login', { status: 401, body: { error: 'wrongSignIn', message: '' } })
    const user = userEvent.setup()
    renderApp('/login', { auth: { status: 'signedOut' } })
    await user.click(await screen.findByRole('radio', { name: 'עובד' }))
    await user.type(screen.getByLabelText(/סיסמה/), 'not my password')
    await user.click(screen.getByRole('button', { name: 'כניסה' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('קוד העסק, שם המשתמש או הסיסמה שגויים.')
    expect(screen.queryByRole('button', { name: 'לכניסה עם קוד' })).not.toBeInTheDocument()
  })

  it('the first time, with the code: a password and a name of their own', async () => {
    const server = fakeServer()
    server.answer('POST /api/auth/activate', { status: 200, body: asEmployee.me })
    server.answer('GET /api/my/shifts', { status: 200, body: { schedule: null, inProblem: false, shifts: [] } })
    const user = userEvent.setup()
    renderApp('/activate', { auth: { status: 'signedOut' } })
    await user.type(await screen.findByLabelText(/קוד העסק/), 'cafe-tlv')
    await user.type(screen.getByLabelText(/שם משתמש/), '101')
    await user.type(screen.getByLabelText(/הקוד מהמנהל/), '482-917')
    await user.type(screen.getByLabelText(/השם שלך/), 'Yossi C')
    await user.type(screen.getByLabelText(/סיסמה חדשה/), 'yossi has a long password')
    await user.click(screen.getByRole('button', { name: 'כניסה' }))

    expect(await screen.findByRole('heading', { name: 'המשמרות שלי' })).toBeInTheDocument()
    expect(server.requests).toContainEqual({
      request: 'POST /api/auth/activate',
      body: {
        businessCode: 'cafe-tlv',
        username: '101',
        code: '482-917',
        displayName: 'Yossi C',
        password: 'yossi has a long password',
      },
    })
  })

  it('a password that is the username: said so, in those words', async () => {
    const server = fakeServer()
    server.answer('POST /api/auth/activate', {
      status: 400,
      body: { error: 'weakPassword', message: '', passwordProblem: 'likeEmail' },
    })
    const user = userEvent.setup()
    renderApp('/activate', { auth: { status: 'signedOut' } })
    await user.type(await screen.findByLabelText(/סיסמה חדשה/), 'yossi.cohen')
    await user.click(screen.getByRole('button', { name: 'כניסה' }))
    await waitFor(() =>
      expect(screen.getByLabelText(/סיסמה חדשה/)).toHaveAccessibleDescription(/לא יכולה להיות שם המשתמש/),
    )
  })
})

describe('the employee app', () => {
  const mine: MyShifts = {
    schedule: { fileName: 'december', rank: 1, period: { start: '2026-12-06', end: '2026-12-12' } },
    inProblem: true,
    shifts: [
      { shift: 'SUN-M', date: '2026-12-06', time: '08:00-16:00', role: 'cashier', preferred: true, double: false },
      { shift: 'TUE-N', date: '2026-12-08', time: '22:00-08:00', role: null, preferred: false, double: true },
    ],
  }

  it('shows their shifts, and nothing of the managers', async () => {
    fakeServer().answer('GET /api/my/shifts', { status: 200, body: mine })
    renderApp('/build/run', { auth: asEmployee })
    const list = await screen.findByRole('list', { name: 'המשמרות שלי' })
    const items = within(list).getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('ראשון 6.12')
    expect(items[0]).toHaveTextContent('08:00-16:00')
    expect(items[0]).toHaveTextContent('★ ביקשת אותה')
    expect(items[1]).toHaveTextContent('כפולה')
    expect(screen.queryByRole('link', { name: 'בניית סידור' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('מחובר')).toHaveTextContent('Yossi C')
  })

  it('no schedule in use yet: said', async () => {
    fakeServer().answer('GET /api/my/shifts', { status: 200, body: { schedule: null, inProblem: false, shifts: [] } })
    renderApp('/', { auth: asEmployee })
    expect(await screen.findByText(/עוד אין סידור שבשימוש/)).toBeInTheDocument()
  })

  it('not in the schedule: said, with what to check', async () => {
    fakeServer().answer('GET /api/my/shifts', { status: 200, body: { ...mine, inProblem: false, shifts: [] } })
    renderApp('/', { auth: asEmployee })
    expect(await screen.findByText(/אינך מופיע\/ה בסידור הזה/)).toBeInTheDocument()
  })
})
