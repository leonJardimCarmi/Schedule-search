// "Forgot my password" in the site (step 6.8)
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { fakeServer } from '../test/fakeServer.ts'
import { renderApp } from '../test/render.tsx'

const TOKEN = 'B'.repeat(43)
const signedOut = { auth: { status: 'signedOut' as const } }

describe('forgot my password', () => {
  it('from the sign-in page: an email, and the same answer whoever it is', async () => {
    const server = fakeServer()
    server.answer('POST /api/auth/forgot', { status: 202 })
    const user = userEvent.setup()
    const { router } = renderApp('/login', signedOut)
    await user.click(await screen.findByRole('link', { name: 'שכחתי סיסמה' }))
    expect(router.state.location.pathname).toBe('/forgot')

    await user.type(screen.getByLabelText(/מייל/), 'dana@example.com')
    await user.click(screen.getByRole('button', { name: 'שלח קישור' }))
    expect(await screen.findByRole('status')).toHaveTextContent(
      /אם יש חשבון עם המייל dana@example.com, שלחנו אליו קישור/,
    )
    expect(server.requests).toContainEqual({ request: 'POST /api/auth/forgot', body: { email: 'dana@example.com' } })
  })

  it('not offered to an employee, who asks the manager for a new code', async () => {
    const user = userEvent.setup()
    renderApp('/login', signedOut)
    await user.click(await screen.findByRole('radio', { name: 'עובד' }))
    expect(screen.queryByRole('link', { name: 'שכחתי סיסמה' })).not.toBeInTheDocument()
  })
})

describe('the link from the email', () => {
  it('a new password; then signed out everywhere, and on to sign in', async () => {
    const server = fakeServer()
    server.answer(`GET /api/auth/reset/${TOKEN}`, { status: 200, body: { email: 'dana@example.com' } })
    server.answer('POST /api/auth/reset', { status: 204 })
    const user = userEvent.setup()
    renderApp(`/reset/${TOKEN}`, signedOut)
    expect(await screen.findByText(/סיסמה חדשה לחשבון/)).toHaveTextContent('dana@example.com')
    await user.type(screen.getByLabelText(/סיסמה חדשה/), 'a brand new password')
    await user.click(screen.getByRole('button', { name: 'שמור סיסמה' }))

    expect(await screen.findByRole('status')).toHaveTextContent('יצאת מכל המכשירים')
    expect(screen.getByRole('link', { name: 'לכניסה' })).toHaveAttribute('href', '/login')
    expect(server.requests).toContainEqual({
      request: 'POST /api/auth/reset',
      body: { token: TOKEN, password: 'a brand new password' },
    })
  })

  it('a weak password: said next to it', async () => {
    const server = fakeServer()
    server.answer(`GET /api/auth/reset/${TOKEN}`, { status: 200, body: { email: 'dana@example.com' } })
    server.answer('POST /api/auth/reset', {
      status: 400,
      body: { error: 'weakPassword', message: '', passwordProblem: 'common' },
    })
    const user = userEvent.setup()
    renderApp(`/reset/${TOKEN}`, signedOut)
    const password = await screen.findByLabelText(/סיסמה חדשה/)
    await user.type(password, 'password123')
    await user.click(screen.getByRole('button', { name: 'שמור סיסמה' }))
    await waitFor(() => expect(password).toHaveAccessibleDescription(/סיסמה נפוצה מדי/))
  })

  it('a link that does not work: said, with a way to ask for a new one', async () => {
    fakeServer().answer(`GET /api/auth/reset/${TOKEN}`, { status: 404, body: { error: 'noReset', message: '' } })
    renderApp(`/reset/${TOKEN}`, signedOut)
    expect(await screen.findByText(/הקישור לא תקף/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'לבקש קישור חדש' })).toHaveAttribute('href', '/forgot')
  })

  it('opens even when someone is signed in on this browser', async () => {
    fakeServer().answer(`GET /api/auth/reset/${TOKEN}`, { status: 200, body: { email: 'dana@example.com' } })
    const { router } = renderApp(`/reset/${TOKEN}`)
    expect(await screen.findByText(/סיסמה חדשה לחשבון/)).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(`/reset/${TOKEN}`)
  })
})
