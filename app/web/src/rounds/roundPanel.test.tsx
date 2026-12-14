// The manager's side of the rounds (A25, step 7.3): open one for the
// problem's period, see who sent what, put it into the problem, close it.
import type { Round, RoundWithSubmissions, Submission } from '@schedule-search/shared'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Draft } from '../problem/draft.ts'
import { emptyTemplate } from '../problem/template.ts'
import { fakeServer } from '../test/fakeServer.ts'
import { renderApp, savedDraft } from '../test/render.tsx'

/** Sunday 3.1 to Tuesday 5.1: an opening and a closing on Sunday, an opening on Monday, and three employees */
const draft: Draft = {
  period: { start: '2027-01-03', end: '2027-01-05' },
  employees: [
    { id: 101, name: 'Yossi', availability: [{ date: '2027-01-04', type: 'unavailable' }] },
    { id: 102, name: 'Avi', availability: [{ date: '2027-01-03', type: 'available' }] },
    { id: 103, name: 'Rina' },
  ],
  shifts: [
    { id: '0103-M', date: '2027-01-03', time: '12:00-17:00', min: 1, wanted: 1 },
    { id: '0103-E', date: '2027-01-03', time: '17:00-23:00', min: 1, wanted: 1 },
    { id: '0104-M', date: '2027-01-04', time: '12:00-17:00', min: 1, wanted: 1 },
  ],
}
const template = emptyTemplate()
template.days[0] = [
  { code: 'M', name: 'פתיחה', time: '12:00-17:00', min: 1, wanted: 1 },
  { code: 'E', name: 'סגירה', time: '17:00-23:00', min: 1, wanted: 1 },
]
const roundShifts = [
  { id: '0103-M', date: '2027-01-03', time: '12:00-17:00', name: 'פתיחה' },
  { id: '0103-E', date: '2027-01-03', time: '17:00-23:00', name: 'סגירה' },
  { id: '0104-M', date: '2027-01-04', time: '12:00-17:00' },
]
const round: Round = { id: 3, period: draft.period, deadline: '2026-12-20', open: true, shifts: roundShifts }
const yossi: Submission = {
  employeeId: 101,
  answers: [
    { shift: '0103-M', type: 'available' },
    { shift: '0104-M', type: 'preferred' },
  ],
  days: [
    { date: '2027-01-03', double: true },
    { date: '2027-01-05', hours: ['08:00-12:00'] },
  ],
  note: 'בחופש בשבוע הבא',
  submittedAt: '2026-12-14T10:00:00Z',
}
const noRound = { status: 404, body: { error: 'noRound', message: '' } }

function openTab(current: RoundWithSubmissions | null, given: Draft = draft) {
  const server = fakeServer()
  server.answer('GET /api/runs/current', { status: 404, body: { error: 'noRun', message: '' } })
  server.answer('GET /api/rounds/current', current ? { status: 200, body: current } : noRound)
  const user = userEvent.setup()
  renderApp('/build/availability', { documents: { draft: { draft: given, fileName: null }, template } })
  return { server, user }
}

describe('the round, in the availability tab', () => {
  it('none yet: opens one for the period, with its shifts and the names of the usual week', async () => {
    const { server, user } = openTab(null)
    expect(await screen.findByText(/פתיחת הגשה לתקופה של הבעיה, 3.1 – 5.1: 3 משמרות/)).toBeInTheDocument()
    const deadline = screen.getByLabelText('תאריך אחרון להגשה (כולל)')
    await user.clear(deadline)
    await user.type(deadline, '2026-12-20')

    server.answer('POST /api/rounds', { status: 201, body: round })
    server.answer('GET /api/rounds/current', { status: 200, body: { round, submissions: [] } })
    await user.click(screen.getByRole('button', { name: 'פתח הגשה' }))
    expect(await screen.findByText(/ההגשה לתקופה 3.1 – 5.1 פתוחה, עד ראשון 20.12 \(כולל\)/)).toBeInTheDocument()
    const opened = server.requests.find((r) => r.request === 'POST /api/rounds')
    expect(opened?.body).toEqual({ period: draft.period, deadline: '2026-12-20', shifts: roundShifts })
    expect(screen.queryByRole('button', { name: 'פתח הגשה' })).not.toBeInTheDocument()
  })

  it('no shifts in the period: nothing to open, and where to make them', async () => {
    openTab(null, { ...draft, shifts: [] })
    expect(await screen.findByText('קודם צריך משמרות לתקופה (בלשונית "משמרות").')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'פתח הגשה' })).toBeDisabled()
  })

  it('who sent and what, in short; and the table of one of them, as they filled it', async () => {
    const { user } = openTab({ round, submissions: [yossi] })
    const table = await screen.findByRole('table', { name: 'מי הגיש' })
    expect(screen.getByText(/הגישו 1 מתוך 3/)).toBeInTheDocument()
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows[0]).toHaveTextContent('✓ 1 · ★ 1 · כפולה ביום אחד · שעות ביום אחד · יש הערה')
    expect(rows[0]).toHaveTextContent(/14\.12 \d\d:\d\d/)
    expect(rows[1]).toHaveTextContent('לא הגיש/ה')
    expect(within(rows[1]).queryByRole('button')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'הצג את ההגשה של Yossi' }))
    expect(screen.getByRole('cell', { name: 'ראשון 3.1, פתיחה 12:00-17:00: זמין' })).toHaveTextContent('✓')
    expect(screen.getByRole('cell', { name: 'שני 4.1, 12:00-17:00 12:00-17:00: מעדיף' })).toHaveTextContent('★')
    expect(screen.getByLabelText('מוכן לכפולה, ראשון 3.1')).toHaveTextContent('✓')
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
    // To read only: nothing to tap
    expect(screen.queryByRole('button', { name: /ראשון 3.1, פתיחה/ })).not.toBeInTheDocument()
    expect(screen.getByText(/שלישי 5.1 08:00-12:00/)).toBeInTheDocument()
    expect(screen.getByText('בחופש בשבוע הבא')).toBeInTheDocument()
  })

  it('puts what was sent into the problem after yes: who sent gets it, who did not stays', async () => {
    const { user } = openTab({ round, submissions: [yossi] })
    await user.click(await screen.findByRole('button', { name: 'הכנס את ההגשות לבעיה' }))
    expect(screen.getByText(/הזמינות בתקופה של Yossi תוחלף במה שהגישו/)).toBeInTheDocument()
    expect(screen.getByText(/מי שלא הגיש \(Avi, Rina\) נשאר כמו שהוא/)).toBeInTheDocument()
    expect(screen.getByText(/ההגשה עדיין פתוחה/)).toBeInTheDocument()
    expect(savedDraft()?.draft.employees[0].availability).toEqual(draft.employees[0].availability)

    await user.click(screen.getByRole('button', { name: 'כן, להכניס' }))
    expect(screen.getByText(/הוכנסו ההגשות של עובד אחד/)).toBeInTheDocument()
    await waitFor(() =>
      expect(savedDraft()?.draft.employees[0].availability).toEqual([
        { date: '2027-01-03', time: '12:00-17:00', type: 'available', double: true },
        { date: '2027-01-04', time: '12:00-17:00', type: 'preferred' },
        { date: '2027-01-05', time: '08:00-12:00', type: 'available' },
      ]),
    )
    expect(savedDraft()?.draft.employees[1]).toEqual(draft.employees[1])
  })

  it('"no" puts nothing in', async () => {
    const { user } = openTab({ round, submissions: [yossi] })
    await user.click(await screen.findByRole('button', { name: 'הכנס את ההגשות לבעיה' }))
    await user.click(screen.getByRole('button', { name: 'ביטול' }))
    expect(screen.getByRole('button', { name: 'הכנס את ההגשות לבעיה' })).toBeInTheDocument()
    expect(savedDraft()?.draft.employees[0].availability).toEqual(draft.employees[0].availability)
  })

  it('closes it after yes, and a new one may be opened', async () => {
    const { server, user } = openTab({ round, submissions: [yossi] })
    await user.click(await screen.findByRole('button', { name: 'סגור את ההגשה' }))
    server.answer('POST /api/rounds/current/close', { status: 204 })
    server.answer('GET /api/rounds/current', {
      status: 200,
      body: { round: { ...round, open: false }, submissions: [yossi] },
    })
    await user.click(screen.getByRole('button', { name: 'כן, לסגור' }))
    expect(await screen.findByText(/ההגשה לתקופה 3.1 – 5.1 נסגרה/)).toBeInTheDocument()
    expect(server.requests.some((r) => r.request === 'POST /api/rounds/current/close')).toBe(true)
    expect(screen.getByText(/הגשה חדשה לתקופה של הבעיה/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'סגור את ההגשה' })).not.toBeInTheDocument()
    // What was sent to it may still go into the problem
    expect(screen.getByRole('button', { name: 'הכנס את ההגשות לבעיה' })).toBeInTheDocument()
  })

  it('a round of another period than the problem: said, and nothing to put in', async () => {
    const other = { ...round, period: { start: '2027-02-01', end: '2027-02-28' } }
    openTab({ round: other, submissions: [yossi] })
    expect(await screen.findByText(/ההגשה היא לתקופה 1.2 – 28.2, והבעיה לתקופה 3.1 – 5.1/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'הכנס את ההגשות לבעיה' })).not.toBeInTheDocument()
  })

  it('a submission of someone who is not in the problem: said, and not put in', async () => {
    openTab({ round, submissions: [{ ...yossi, employeeId: 104 }] })
    expect(await screen.findByText(/הגישו גם עובדים שאינם בבעיה \(מספר 104\)/)).toBeInTheDocument()
    expect(screen.getByText(/הגישו 0 מתוך 3/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'הכנס את ההגשות לבעיה' })).not.toBeInTheDocument()
  })

  it('the server says no: said', async () => {
    const { server, user } = openTab(null)
    await screen.findByRole('button', { name: 'פתח הגשה' })
    server.answer('POST /api/rounds', { status: 409, body: { error: 'roundOpen', message: '' } })
    await user.click(screen.getByRole('button', { name: 'פתח הגשה' }))
    expect(await screen.findByText('כבר יש הגשה פתוחה. צריך לסגור אותה קודם.')).toBeInTheDocument()
  })
})
