// The employee's own app (A22, A25): their shifts (6.6), and their
// availability for the round the manager opened (7.2).
import type { MyRound, MyShifts, Round, RoundShift, Submission } from '@schedule-search/shared'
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

/**
 * Two shifts on Sunday, one on Monday with no name, and nothing on the other
 * days; until Sunday 20.12. Not in date order, as a problem whose shifts were
 * changed by hand: the days are shown in it all the same.
 */
const shifts: RoundShift[] = [
  { id: '0104-N', date: '2027-01-04', time: '23:00-07:00' },
  { id: '0103-M', date: '2027-01-03', time: '12:00-17:00', name: 'פתיחה', role: 'cashier' },
  { id: '0103-E', date: '2027-01-03', time: '17:00-23:00', name: 'סגירה' },
]
const round: Round = {
  id: 7,
  period: { start: '2027-01-03', end: '2027-01-06' },
  deadline: '2026-12-20',
  open: true,
  shifts,
}
const sent: Submission = {
  employeeId: 101,
  answers: [
    { shift: '0103-M', type: 'preferred' },
    { shift: '0103-E', type: 'unavailable' },
  ],
  days: [{ date: '2027-01-03', note: 'עד 20:00', double: true }],
  note: 'בחופש',
  submittedAt: '2026-12-14T09:00:00Z',
}

function open(myRound: MyRound, shifts: MyShifts = noShifts, path = '/') {
  const server = fakeServer()
  server.answer('GET /api/my/shifts', { status: 200, body: shifts })
  server.answer('GET /api/my/round', { status: 200, body: myRound })
  return { server, user: userEvent.setup(), ...renderApp(path, { auth: asEmployee }) }
}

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
  it("a round waiting for them: its tab opens, with the days that have shifts and each shift's name", async () => {
    open({ round, mine: null })
    expect(await screen.findByRole('tab', { name: /הזמינות שלי/, selected: true })).toBeInTheDocument()
    expect(screen.getByLabelText('מחכה לך')).toBeInTheDocument()
    const days = within(screen.getByRole('list', { name: 'הימים' })).getAllByRole('listitem')
    expect(days.map((d) => d.getAttribute('aria-label'))).toEqual(['ראשון 3.1', 'שני 4.1'])
    const opening = screen.getByRole('group', { name: 'ראשון 3.1 פתיחה' })
    expect(opening).toHaveTextContent('פתיחה12:00-17:00cashier')
    expect(opening).toHaveTextContent('לא סומן: לא תשובץ בה')
    // A shift with no name is called by its hours
    expect(screen.getByRole('group', { name: 'שני 4.1 23:00-07:00' })).toBeInTheDocument()
    expect(screen.getByText(/אפשר לשלוח עד ראשון 20.12 \(כולל\)/)).toBeInTheDocument()
    expect(screen.getByText('3 משמרות לא סומנו. בהן לא תשובץ.')).toBeInTheDocument()
  })

  it('answers each shift, sends them in the order of the shifts with the note, and says it was sent', async () => {
    const { server, user } = open({ round, mine: null })
    // Not in the order of the round's shifts: they are sent in it
    await user.click(await screen.findByRole('button', { name: 'מעדיף, ראשון 3.1 פתיחה' }))
    await user.click(screen.getByRole('button', { name: 'זמין, שני 4.1 23:00-07:00' }))
    expect(screen.getByRole('button', { name: 'מעדיף, ראשון 3.1 פתיחה' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('group', { name: 'ראשון 3.1 פתיחה' })).toHaveTextContent('מעדיף')
    expect(screen.getByText('משמרת אחת לא סומנו. בהן לא תשובץ.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('הערה כללית למנהל (לא חובה)'), ' בחופש ')

    const answers = [
      { shift: '0104-N', type: 'available' },
      { shift: '0103-M', type: 'preferred' },
    ]
    server.answer('PUT /api/my/round', { status: 200, body: { ...sent, answers, days: [], note: 'בחופש' } })
    await user.click(screen.getByRole('button', { name: 'שלח למנהל' }))
    expect(await screen.findByText(/שלחת. המנהל רואה את הזמינות שלך/)).toBeInTheDocument()
    expect(sentBodies(server)).toEqual([{ answers, days: [], note: 'בחופש' }])
    expect(screen.getByLabelText('הערה כללית למנהל (לא חובה)')).toHaveValue('בחופש')
    expect(screen.getByRole('button', { name: 'שלח שוב' })).toBeDisabled()
    expect(screen.queryByLabelText('מחכה לך')).not.toBeInTheDocument()
  })

  it('the same button again clears the shift', async () => {
    const { user } = open({ round, mine: null })
    const available = await screen.findByRole('button', { name: 'זמין, ראשון 3.1 סגירה' })
    await user.click(available)
    await user.click(available)
    expect(available).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('group', { name: 'ראשון 3.1 סגירה' })).toHaveTextContent('לא סומן')
  })

  it('available in every shift not marked, and the marked ones stay', async () => {
    const { user } = open({ round, mine: null })
    await user.click(await screen.findByRole('button', { name: 'לא זמין, ראשון 3.1 סגירה' }))
    await user.click(screen.getByRole('button', { name: 'זמין בכל המשמרות שלא סימנתי' }))
    expect(screen.getByRole('group', { name: 'ראשון 3.1 פתיחה' })).toHaveTextContent('זמין')
    expect(screen.getByRole('group', { name: 'ראשון 3.1 סגירה' })).toHaveTextContent('לא זמין')
    expect(screen.getByRole('button', { name: 'זמין, שני 4.1 23:00-07:00' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByText(/לא סומנו/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'זמין בכל המשמרות שלא סימנתי' })).toBeDisabled()
  })

  it('a note for a day and a double are sent with the day; a day with one shift has no double', async () => {
    const { server, user } = open({ round, mine: null })
    await user.click(await screen.findByRole('button', { name: 'הערה ליום, ראשון 3.1' }))
    await user.type(screen.getByLabelText('הערה, ראשון 3.1'), ' יכול רק עד 15:00 ')
    await user.click(screen.getByLabelText('מוכן לכפולה, ראשון 3.1'))
    await user.click(screen.getByRole('button', { name: 'הערה ליום, שני 4.1' }))
    expect(screen.queryByLabelText('מוכן לכפולה, שני 4.1')).not.toBeInTheDocument()
    // A note typed and erased leaves nothing of the day
    await user.type(screen.getByLabelText('הערה, שני 4.1'), 'x')
    await user.clear(screen.getByLabelText('הערה, שני 4.1'))
    const day = { date: '2027-01-03', note: 'יכול רק עד 15:00', double: true }
    server.answer('PUT /api/my/round', { status: 200, body: { ...sent, answers: [], days: [day], note: null } })
    await user.click(screen.getByRole('button', { name: 'שלח למנהל' }))
    expect(sentBodies(server)).toEqual([{ answers: [], days: [{ ...day, note: ' יכול רק עד 15:00 ' }] }])
    // What the server kept, trimmed, is what is on the screen: nothing waits to be sent
    expect(await screen.findByText(/שלחת. המנהל רואה את הזמינות שלך/)).toBeInTheDocument()
    expect(screen.getByLabelText('הערה, ראשון 3.1')).toHaveValue('יכול רק עד 15:00')
  })

  it('sent before: what they sent, the shifts tab first, and a change waits for "send again"', async () => {
    const { user } = open({ round, mine: sent })
    expect(await screen.findByRole('tab', { name: 'המשמרות שלי', selected: true })).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: /הזמינות שלי/ }))
    expect(screen.getByRole('button', { name: 'לא זמין, ראשון 3.1 סגירה' })).toHaveAttribute('aria-pressed', 'true')
    // A day with a note opens with it
    expect(screen.getByLabelText('הערה, ראשון 3.1')).toHaveValue('עד 20:00')
    expect(screen.getByLabelText('מוכן לכפולה, ראשון 3.1')).toBeChecked()
    expect(screen.getByRole('button', { name: 'שלח שוב' })).toBeDisabled()
    await user.click(screen.getByLabelText('מוכן לכפולה, ראשון 3.1'))
    expect(screen.getByText(/יש שינויים שעוד לא נשלחו/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'שלח שוב' })).toBeEnabled()
  })

  it('a change only in the general note waits for "send again" too', async () => {
    const { user } = open({ round, mine: sent })
    await user.click(await screen.findByRole('tab', { name: /הזמינות שלי/ }))
    await user.type(screen.getByLabelText('הערה כללית למנהל (לא חובה)'), ' בשבוע הראשון')
    expect(screen.getByText(/יש שינויים שעוד לא נשלחו/)).toBeInTheDocument()
  })

  it('closed while they worked: said, and nothing is lost on the screen', async () => {
    const { server, user } = open({ round, mine: null })
    await user.click(await screen.findByRole('button', { name: 'זמין, ראשון 3.1 פתיחה' }))
    server.answer('PUT /api/my/round', { status: 409, body: { error: 'roundClosed', message: 'closed' } })
    await user.click(screen.getByRole('button', { name: 'שלח למנהל' }))
    expect(await screen.findByText(/ההגשה נסגרה/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'זמין, ראשון 3.1 פתיחה' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('a closed round: what they sent, to read only', async () => {
    const { user } = open({ round: { ...round, open: false }, mine: sent })
    await user.click(await screen.findByRole('tab', { name: /הזמינות שלי/ }))
    expect(screen.getByText('ההגשה לתקופה 3.1 – 6.1 נסגרה.')).toBeInTheDocument()
    const what = within(screen.getByRole('list', { name: 'מה ששלחת' })).getAllByRole('listitem')
    expect(what[0]).toHaveTextContent('ראשון 3.1: פתיחה: מעדיף · סגירה: לא זמין · מוכן לכפולה · "עד 20:00"')
    expect(what[1]).toHaveTextContent('שני 4.1: 23:00-07:00: לא סומן')
    expect(screen.queryByRole('button', { name: /שלח/ })).not.toBeInTheDocument()
  })

  it('no round yet: said', async () => {
    const { user } = open({ round: null, mine: null })
    await user.click(await screen.findByRole('tab', { name: /הזמינות שלי/ }))
    expect(screen.getByText(/אין כרגע הגשה פתוחה/)).toBeInTheDocument()
  })
})
