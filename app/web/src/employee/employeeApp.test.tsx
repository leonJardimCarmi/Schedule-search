// The employee's own app (A22, A25): their shifts (6.6), and their
// availability for the round the manager opened (7.2).
import type { MyRound, MyShifts, Round, Submission } from '@schedule-search/shared'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { fakeServer } from '../test/fakeServer.ts'
import { renderApp, TEST_ME } from '../test/render.tsx'

const asEmployee = {
  status: 'signedIn' as const,
  me: { ...TEST_ME, person: { ...TEST_ME.person, displayName: 'Yossi C' }, role: 'employee' as const },
}
const noShifts: MyShifts = { schedule: null, inProblem: false, shifts: [] }

/** Sunday to Wednesday, until Sunday 20.12 */
const round: Round = { id: 7, period: { start: '2027-01-03', end: '2027-01-06' }, deadline: '2026-12-20', open: true }
const sent: Submission = {
  employeeId: 101,
  lines: [
    { date: '2027-01-03', type: 'available' },
    { date: '2027-01-04', type: 'unavailable' },
  ],
  note: 'בחופש',
  submittedAt: '2026-12-14T09:00:00Z',
}

function open(myRound: MyRound, shifts: MyShifts = noShifts, path = '/') {
  const server = fakeServer()
  server.answer('GET /api/my/shifts', { status: 200, body: shifts })
  server.answer('GET /api/my/round', { status: 200, body: myRound })
  return { server, user: userEvent.setup(), ...renderApp(path, { auth: asEmployee }) }
}

const day = (name: string) => screen.getByRole('listitem', { name })
const sentBodies = (server: ReturnType<typeof fakeServer>) =>
  server.requests.filter((r) => r.request === 'PUT /api/my/round').map((r) => r.body)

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
    open({ round: null, mine: null }, mine, '/build/run')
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
    open({ round: null, mine: null }, noShifts)
    expect(await screen.findByText(/עוד אין סידור שבשימוש/)).toBeInTheDocument()
  })

  it('not in the schedule: said, with what to check', async () => {
    open({ round: null, mine: null }, { ...mine, inProblem: false, shifts: [] })
    expect(await screen.findByText(/אינך מופיע\/ה בסידור הזה/)).toBeInTheDocument()
  })
})

describe('my availability', () => {
  it('a round waiting for them: its tab opens, with a row for each day, none marked', async () => {
    open({ round, mine: null })
    expect(await screen.findByRole('tab', { name: /הזמינות שלי/, selected: true })).toBeInTheDocument()
    expect(screen.getByLabelText('מחכה לך')).toBeInTheDocument()
    const days = within(screen.getByRole('list', { name: 'הימים' })).getAllByRole('listitem')
    expect(days.map((d) => d.getAttribute('aria-label'))).toEqual(['ראשון 3.1', 'שני 4.1', 'שלישי 5.1', 'רביעי 6.1'])
    expect(days[0]).toHaveTextContent('לא סומן: לא תשובץ ביום הזה')
    expect(screen.getByText(/אפשר לשלוח עד ראשון 20.12 \(כולל\)/)).toBeInTheDocument()
    expect(screen.getByText('4 ימים לא סומנו. בהם לא תשובץ.')).toBeInTheDocument()
  })

  it('marks whole days, sends them with the note, and says it was sent', async () => {
    const { server, user } = open({ round, mine: null })
    // Not in date order: the lines are sent in it
    await user.click(await screen.findByRole('button', { name: 'לא זמין, שלישי 5.1' }))
    await user.click(screen.getByRole('button', { name: 'זמין, ראשון 3.1' }))
    await user.click(screen.getByRole('button', { name: 'מעדיף, שני 4.1' }))
    expect(screen.getByRole('button', { name: 'מעדיף, שני 4.1' })).toHaveAttribute('aria-pressed', 'true')
    expect(day('שני 4.1')).toHaveTextContent('מעדיף כל היום')
    expect(screen.getByText('יום אחד לא סומנו. בהם לא תשובץ.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('הערה למנהל (לא חובה)'), ' בחופש ')

    const lines = [
      { date: '2027-01-03', type: 'available' },
      { date: '2027-01-04', type: 'preferred' },
      { date: '2027-01-05', type: 'unavailable' },
    ]
    server.answer('PUT /api/my/round', { status: 200, body: { ...sent, lines, note: 'בחופש' } })
    await user.click(screen.getByRole('button', { name: 'שלח למנהל' }))
    expect(await screen.findByText(/שלחת. המנהל רואה את הזמינות שלך/)).toBeInTheDocument()
    expect(sentBodies(server)).toEqual([{ lines, note: 'בחופש' }])
    expect(screen.getByLabelText('הערה למנהל (לא חובה)')).toHaveValue('בחופש')
    expect(screen.getByRole('button', { name: 'שלח שוב' })).toBeDisabled()
    expect(screen.queryByLabelText('מחכה לך')).not.toBeInTheDocument()
  })

  it('the same button again clears the day', async () => {
    const { user } = open({ round, mine: null })
    const available = await screen.findByRole('button', { name: 'זמין, ראשון 3.1' })
    await user.click(available)
    await user.click(available)
    expect(available).toHaveAttribute('aria-pressed', 'false')
    expect(day('ראשון 3.1')).toHaveTextContent('לא סומן')
  })

  it('available on every day not marked, and the marked ones stay', async () => {
    const { user } = open({ round, mine: null })
    await user.click(await screen.findByRole('button', { name: 'לא זמין, שני 4.1' }))
    await user.click(screen.getByRole('button', { name: 'זמין בכל הימים שלא סימנתי' }))
    expect(day('ראשון 3.1')).toHaveTextContent('זמין כל היום')
    expect(day('שני 4.1')).toHaveTextContent('לא זמין כל היום')
    expect(day('רביעי 6.1')).toHaveTextContent('זמין כל היום')
    expect(screen.queryByText(/לא סומנו/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'זמין בכל הימים שלא סימנתי' })).toBeDisabled()
  })

  it('hours on a day: a line with hours and a double is sent as it is', async () => {
    const { server, user } = open({ round, mine: null })
    await user.click(await screen.findByRole('button', { name: 'שעות, רביעי 6.1' }))
    await user.click(screen.getByRole('button', { name: 'הוסף שורה' }))
    await user.click(screen.getByLabelText('מאשר כפולה'))
    expect(day('רביעי 6.1')).toHaveTextContent('זמין 08:00-16:00, מאשר כפולה')
    expect(screen.getByRole('button', { name: 'שעות, רביעי 6.1' })).toHaveAttribute('aria-pressed', 'true')
    server.answer('PUT /api/my/round', { status: 200, body: sent })
    await user.click(screen.getByRole('button', { name: 'שלח למנהל' }))
    expect(sentBodies(server)).toEqual([
      { lines: [{ date: '2027-01-06', type: 'available', time: '08:00-16:00', double: true }] },
    ])
  })

  it('sent before: what they sent, the shifts tab first, and a change waits for "send again"', async () => {
    const { user } = open({ round, mine: sent })
    expect(await screen.findByRole('tab', { name: 'המשמרות שלי', selected: true })).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: /הזמינות שלי/ }))
    expect(day('שני 4.1')).toHaveTextContent('לא זמין כל היום')
    expect(screen.getByLabelText('הערה למנהל (לא חובה)')).toHaveValue('בחופש')
    expect(screen.getByRole('button', { name: 'שלח שוב' })).toBeDisabled()
    await user.type(screen.getByLabelText('הערה למנהל (לא חובה)'), ' בשבוע הראשון')
    expect(screen.getByText(/יש שינויים שעוד לא נשלחו/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'שלח שוב' })).toBeEnabled()
  })

  it('closed while they worked: said, and nothing is lost on the screen', async () => {
    const { server, user } = open({ round, mine: null })
    await user.click(await screen.findByRole('button', { name: 'זמין, ראשון 3.1' }))
    server.answer('PUT /api/my/round', { status: 409, body: { error: 'roundClosed', message: 'closed' } })
    await user.click(screen.getByRole('button', { name: 'שלח למנהל' }))
    expect(await screen.findByText(/ההגשה נסגרה/)).toBeInTheDocument()
    expect(day('ראשון 3.1')).toHaveTextContent('זמין כל היום')
  })

  it('a closed round: what they sent, to read only', async () => {
    const { user } = open({ round: { ...round, open: false }, mine: sent })
    await user.click(await screen.findByRole('tab', { name: /הזמינות שלי/ }))
    expect(screen.getByText('ההגשה לתקופה 3.1 – 6.1 נסגרה.')).toBeInTheDocument()
    const what = within(screen.getByRole('list', { name: 'מה ששלחת' })).getAllByRole('listitem')
    expect(what[1]).toHaveTextContent('שני 4.1: לא זמין כל היום')
    expect(what[2]).toHaveTextContent('שלישי 5.1: לא סומן')
    expect(screen.queryByRole('button', { name: /שלח/ })).not.toBeInTheDocument()
  })

  it('no round yet: said', async () => {
    const { user } = open({ round: null, mine: null })
    await user.click(await screen.findByRole('tab', { name: /הזמינות שלי/ }))
    expect(screen.getByText(/אין כרגע הגשה פתוחה/)).toBeInTheDocument()
  })
})
