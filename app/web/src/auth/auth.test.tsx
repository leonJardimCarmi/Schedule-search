import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { vi } from 'vitest'
import { fakeServer } from '../test/fakeServer.ts'
import { renderApp, TEST_ME } from '../test/render.tsx'
import { returnTo } from './authContext.ts'

afterEach(() => vi.unstubAllGlobals())

const notSignedIn = { status: 401, body: { error: 'notSignedIn', message: 'sign in first' } }

/** The app as it really opens: it asks the server who is signed in */
function openApp(path = '/') {
  return renderApp(path, { auth: null })
}

async function signIn(email: string, password: string) {
  const user = userEvent.setup()
  await user.type(await screen.findByLabelText(/מייל/), email)
  await user.type(screen.getByLabelText(/סיסמה/), password)
  await user.click(screen.getByRole('button', { name: 'כניסה' }))
}

describe('signing in', () => {
  it('without a session: the sign-in page, and after it, the page that was asked for', async () => {
    const server = fakeServer()
    server.answer('GET /api/me', notSignedIn)
    server.answer('POST /api/auth/login', { status: 200, body: TEST_ME })
    server.answer('GET /api/runs/current', { status: 404, body: { error: 'noRun', message: '' } })
    const { router } = openApp('/build/run')

    expect(await screen.findByRole('heading', { name: 'כניסה' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
    await signIn('dana@example.com', 'a long enough password')

    await waitFor(() => expect(router.state.location.pathname).toBe('/build/run'))
    expect(server.requests).toContainEqual({
      request: 'POST /api/auth/login',
      body: { email: 'dana@example.com', password: 'a long enough password' },
    })
    expect(await screen.findByLabelText('מחובר')).toHaveTextContent('Dana · Cafe')
  })

  it('a wrong email or password: says so, and stays', async () => {
    const server = fakeServer()
    server.answer('GET /api/me', notSignedIn)
    server.answer('POST /api/auth/login', { status: 401, body: { error: 'wrongSignIn', message: '' } })
    const { router } = openApp()
    await signIn('dana@example.com', 'wrong password')
    expect(await screen.findByRole('alert')).toHaveTextContent('המייל או הסיסמה שגויים.')
    expect(router.state.location.pathname).toBe('/login')
  })

  it('too many attempts: says how long to wait, in minutes', async () => {
    const server = fakeServer()
    server.answer('GET /api/me', notSignedIn)
    server.answer('POST /api/auth/login', {
      status: 429,
      body: { error: 'tooManyAttempts', message: '', retryAfterSeconds: 790 },
    })
    openApp()
    await signIn('dana@example.com', 'a long enough password')
    expect(await screen.findByRole('alert')).toHaveTextContent('נסה שוב בעוד 14 דקות')
  })

  it('a session that is there: straight to the app', async () => {
    const server = fakeServer()
    server.answer('GET /api/me', { status: 200, body: TEST_ME })
    openApp()
    expect(await screen.findByLabelText('מחובר')).toHaveTextContent('Dana · Cafe')
  })

  it('no server: says so, and asks again on request', async () => {
    const server = fakeServer()
    server.answer('GET /api/me', 'unreachable')
    openApp()
    const retry = await screen.findByRole('button', { name: 'נסה שוב' })
    expect(screen.getByText(/אין חיבור לשרת/)).toBeInTheDocument()

    server.answer('GET /api/me', { status: 200, body: TEST_ME })
    await userEvent.setup().click(retry)
    expect(await screen.findByLabelText('מחובר')).toBeInTheDocument()
  })

  it('signed in already: the sign-in page goes on to the app', async () => {
    const { router } = renderApp('/login')
    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
  })
})

describe('signing out, and a session that ends', () => {
  it('"יציאה" ends the session in the server, and goes to the sign-in page', async () => {
    const server = fakeServer()
    server.answer('POST /api/auth/logout', { status: 204 })
    const { router } = renderApp('/')
    await userEvent.setup().click(await screen.findByRole('button', { name: 'יציאה' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(server.requests.map((r) => r.request)).toContain('POST /api/auth/logout')
  })

  it('a request that finds the session gone brings back the sign-in page', async () => {
    const server = fakeServer()
    server.answer('GET /api/runs/current', notSignedIn)
    const { router } = renderApp('/build/run')
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
  })
})

describe('signing up', () => {
  async function fill(user: ReturnType<typeof userEvent.setup>, password = 'a long enough password') {
    await user.type(await screen.findByLabelText(/שם העסק/), 'Cafe')
    await user.type(screen.getByLabelText(/קוד העסק/), 'cafe-tlv')
    await user.type(screen.getByLabelText(/השם שלך/), 'Dana')
    await user.type(screen.getByLabelText(/מייל/), 'dana@example.com')
    await user.type(screen.getByLabelText(/סיסמה/), password)
    await user.click(screen.getByRole('button', { name: 'פתיחת חשבון' }))
  }

  it('opens the business, and goes to the app signed in', async () => {
    const server = fakeServer()
    server.answer('GET /api/me', notSignedIn)
    server.answer('POST /api/auth/register', { status: 201, body: TEST_ME })
    const { router } = openApp('/signup')
    await fill(userEvent.setup())

    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(server.requests).toContainEqual({
      request: 'POST /api/auth/register',
      body: {
        businessName: 'Cafe',
        businessCode: 'cafe-tlv',
        displayName: 'Dana',
        email: 'dana@example.com',
        password: 'a long enough password',
      },
    })
  })

  it('a business code that is taken: said next to that field', async () => {
    const server = fakeServer()
    server.answer('GET /api/me', notSignedIn)
    server.answer('POST /api/auth/register', { status: 409, body: { error: 'businessCodeTaken', message: '' } })
    openApp('/signup')
    await fill(userEvent.setup())
    const code = screen.getByLabelText(/קוד העסק/)
    await waitFor(() => expect(code).toHaveAccessibleDescription(/לעסק אחר כבר יש את הקוד הזה/))
  })

  it('a password that is too common: said next to the password, in words', async () => {
    const server = fakeServer()
    server.answer('GET /api/me', notSignedIn)
    server.answer('POST /api/auth/register', {
      status: 400,
      body: { error: 'weakPassword', message: '', passwordProblem: 'common' },
    })
    openApp('/signup')
    await fill(userEvent.setup(), 'password123')
    const password = screen.getByLabelText(/סיסמה/)
    await waitFor(() => expect(password).toHaveAccessibleDescription(/סיסמה נפוצה מדי/))
  })
})

describe('returnTo', () => {
  it('goes back only to a page of this site', () => {
    expect(returnTo({ from: '/build/run' })).toBe('/build/run')
    expect(returnTo({ from: '//evil.example/x' })).toBe('/')
    expect(returnTo({ from: 'https://evil.example' })).toBe('/')
    expect(returnTo(null)).toBe('/')
  })
})
