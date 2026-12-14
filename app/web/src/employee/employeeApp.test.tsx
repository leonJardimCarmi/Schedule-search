// The employee's own app (A22, A25): their shifts (6.6), and their
// availability for the round the manager opened (7.2).
import type { MyRound, MyShifts, Round, RoundShift, Submission } from '@schedule-search/shared'
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeServer } from '../test/fakeServer.ts'
import { keepForOffline, offlineShifts } from './offline.ts'
import { renderApp, TEST_ME } from '../test/render.tsx'

const asEmployee = {
  status: 'signedIn' as const,
  me: { ...TEST_ME, person: { ...TEST_ME.person, displayName: 'Yossi C' }, role: 'employee' as const },
}
const noShifts: MyShifts = { schedule: null, inProblem: false, shifts: [], summary: null }

/**
 * Two weeks (Sunday 3.1 to Tuesday 12.1), until Sunday 20.12. Sunday has two
 * shifts with names, Monday the opening and a night with no name, and the
 * second Sunday an opening. Not in date order, as a problem whose shifts were
 * changed by hand: the table is in date order all the same.
 */
const shifts: RoundShift[] = [
  { id: '0104-N', date: '2027-01-04', time: '23:00-07:00' },
  { id: '0103-M', date: '2027-01-03', time: '12:00-17:00', name: 'פתיחה', role: 'cashier' },
  { id: '0103-E', date: '2027-01-03', time: '17:00-23:00', name: 'סגירה' },
  { id: '0104-M', date: '2027-01-04', time: '12:00-17:00', name: 'פתיחה' },
  { id: '0110-M', date: '2027-01-10', time: '12:00-17:00', name: 'פתיחה' },
]
const round: Round = {
  id: 7,
  period: { start: '2027-01-03', end: '2027-01-12' },
  deadline: '2026-12-20',
  open: true,
  shifts,
}
const sent: Submission = {
  employeeId: 101,
  answers: [
    { shift: '0103-M', type: 'preferred' },
    { shift: '0104-M', type: 'available' },
  ],
  days: [{ date: '2027-01-03', double: true, hours: ['18:00-22:00'] }],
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
  /** Two weeks, Sunday 6.12 to Saturday 19.12: two shifts in the first, one in the second */
  const mine: MyShifts = {
    schedule: { fileName: 'december', rank: 1, period: { start: '2026-12-06', end: '2026-12-19' } },
    inProblem: true,
    shifts: [
      { shift: 'SUN-M', date: '2026-12-06', time: '08:00-16:00', role: 'cashier', preferred: true, double: false },
      { shift: 'TUE-N', date: '2026-12-08', time: '22:00-08:00', role: null, preferred: false, double: true },
      { shift: 'MON2-M', date: '2026-12-14', time: '08:00-16:00', role: null, preferred: false, double: false },
    ],
    summary: {
      shifts: 3,
      minutes: 1590,
      weeks: [
        { start: '2026-12-06', end: '2026-12-12', shifts: 2 },
        { start: '2026-12-13', end: '2026-12-19', shifts: 1 },
      ],
    },
  }
  const at = (now: string) => vi.useFakeTimers({ now: new Date(now), toFake: ['Date'] })
  afterEach(() => vi.useRealTimers())

  it('the next shift first, the numbers of the period, and the shifts week by week', async () => {
    at('2026-12-07T10:00:00')
    open({ round: null, mine: null }, mine, '/build/run')
    const next = await screen.findByLabelText('המשמרת הבאה שלך')
    expect(next).toHaveTextContent('שלישי 8.12')
    expect(next).toHaveTextContent('22:00-08:00')
    expect(next).toHaveTextContent('מחר')
    expect(next).toHaveTextContent('כפולה')
    // As the engine wrote them: 1590 minutes are 26:30 hours
    expect(screen.getByLabelText('בתקופה')).toHaveTextContent('בתקופה: 3 משמרות · 26:30 שעות')
    expect(screen.getByRole('heading', { name: '6.12–12.12 · 2 משמרות' })).toBeInTheDocument()
    const first = within(screen.getByRole('list', { name: 'השבוע 6.12–12.12' })).getAllByRole('listitem')
    expect(first).toHaveLength(2)
    expect(first[0]).toHaveTextContent('ראשון 6.12')
    expect(first[0]).toHaveTextContent('★ ביקשת אותה')
    expect(first[1]).toHaveTextContent('שלישי 8.12')
    expect(screen.getByRole('heading', { name: '13.12–19.12 · משמרת אחת' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /שעברו|שעבר/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'בניית סידור' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('מחובר')).toHaveTextContent('Yossi C')
  })

  it('a week that ended is folded, and shown on request; a shift today says so', async () => {
    at('2026-12-14T07:00:00')
    const { user } = open({ round: null, mine: null }, mine)
    expect(await screen.findByLabelText('המשמרת הבאה שלך')).toHaveTextContent('היום')
    expect(screen.queryByRole('heading', { name: /^6.12–12.12/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'הצג שבוע אחד שעבר' }))
    expect(screen.getByRole('list', { name: 'השבוע 6.12–12.12' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'הסתר את השבועות שעברו' }))
    expect(screen.queryByRole('heading', { name: /^6.12–12.12/ })).not.toBeInTheDocument()
  })

  it('a week is folded only after its last day', async () => {
    at('2026-12-12T22:00:00')
    open({ round: null, mine: null }, mine)
    expect(await screen.findByRole('heading', { name: '6.12–12.12 · 2 משמרות' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /שעבר/ })).not.toBeInTheDocument()
  })

  it('after the last shift: said, and every week folded', async () => {
    at('2026-12-21T10:00:00')
    open({ round: null, mine: null }, mine)
    expect(await screen.findByText('אין לך עוד משמרות בתקופה הזו.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'הצג 2 שבועות שעברו' })).toBeInTheDocument()
  })

  it('a period that starts inside a week: the week is said from its start, and a week with none says so', async () => {
    at('2026-12-01T10:00:00')
    const late = {
      ...mine,
      schedule: { ...mine.schedule!, period: { start: '2026-12-08', end: '2026-12-17' } },
      shifts: [mine.shifts[1]],
      summary: {
        shifts: 1,
        minutes: 600,
        weeks: [
          { ...mine.summary!.weeks[0], shifts: 1 },
          { ...mine.summary!.weeks[1], shifts: 0 },
        ],
      },
    }
    open({ round: null, mine: null }, late)
    expect(await screen.findByRole('heading', { name: '8.12–12.12 · משמרת אחת' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '13.12–17.12 · אין משמרות' })).toBeInTheDocument()
    expect(screen.getByLabelText('המשמרת הבאה שלך')).not.toHaveTextContent(/היום|מחר/)
  })

  it('no schedule in use yet: said', async () => {
    open({ round: null, mine: null }, noShifts)
    expect(await screen.findByText(/עוד אין סידור שבשימוש/)).toBeInTheDocument()
  })

  it('not in the schedule: said, with what to check', async () => {
    open({ round: null, mine: null }, { ...mine, inProblem: false, shifts: [], summary: null })
    expect(await screen.findByText(/אינך מופיע\/ה בסידור הזה/)).toBeInTheDocument()
    expect(screen.queryByLabelText('בתקופה')).not.toBeInTheDocument()
  })
})

const cell = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}: `) })
const opening = 'ראשון 3.1, פתיחה 12:00-17:00'

describe('my availability', () => {
  it('a round waiting for them: its tab opens, with a table of the first week, days by shifts', async () => {
    open({ round, mine: null })
    expect(await screen.findByRole('tab', { name: /הזמינות שלי/, selected: true })).toBeInTheDocument()
    expect(screen.getByLabelText('מחכה לך')).toBeInTheDocument()
    const table = screen.getByRole('table', { name: 'השבוע 3.1–9.1' })
    const headers = within(table)
      .getAllByRole('columnheader')
      .map((h) => h.textContent)
    expect(headers).toEqual(['משמרת', 'ראשון3.1', 'שני4.1', 'שלישי5.1', 'רביעי6.1', 'חמישי7.1', 'שישי8.1', 'שבת9.1'])
    // The rows in the order of the day, and a shift with no name called by its hours
    const rows = within(table)
      .getAllByRole('rowheader')
      .map((h) => h.textContent)
    expect(rows).toEqual(['פתיחה12:00-17:00', 'סגירה17:00-23:00', '23:00-07:00', 'כפולה', 'שעות'])
    expect(cell(opening)).toHaveAccessibleName(`${opening}: לא סומן`)
    expect(within(table).getByLabelText('שני 4.1: אין סגירה')).toHaveTextContent('—')
    expect(screen.getByText(/אפשר לשלוח עד ראשון 20.12 \(כולל\)/)).toBeInTheDocument()
    expect(screen.getByText('5 משמרות לא סומנו. בהן לא תשובץ.')).toBeInTheDocument()
  })

  it('a tap goes empty, available, preferred, and empty again', async () => {
    const { user } = open({ round, mine: null })
    await screen.findByRole('table')
    await user.click(cell(opening))
    expect(cell(opening)).toHaveAccessibleName(`${opening}: זמין`)
    expect(cell(opening)).toHaveTextContent('✓')
    await user.click(cell(opening))
    expect(cell(opening)).toHaveAccessibleName(`${opening}: מעדיף`)
    expect(cell(opening)).toHaveTextContent('★')
    await user.click(cell(opening))
    expect(cell(opening)).toHaveAccessibleName(`${opening}: לא סומן`)
  })

  it('sends the answers in the order of the shifts, with the note, and says it was sent', async () => {
    const { server, user } = open({ round, mine: null })
    await screen.findByRole('table')
    await user.click(cell(opening))
    await user.click(cell(opening))
    await user.click(cell('שני 4.1, 23:00-07:00 23:00-07:00'))
    expect(screen.getByText('3 משמרות לא סומנו. בהן לא תשובץ.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('הערה למנהל (לא חובה)'), ' בחופש ')

    const answers = [
      { shift: '0104-N', type: 'available' },
      { shift: '0103-M', type: 'preferred' },
    ]
    server.answer('PUT /api/my/round', { status: 200, body: { ...sent, answers, days: [], note: 'בחופש' } })
    await user.click(screen.getByRole('button', { name: 'שלח למנהל' }))
    expect(await screen.findByText(/שלחת. המנהל רואה את הזמינות שלך/)).toBeInTheDocument()
    expect(sentBodies(server)).toEqual([{ answers, days: [], note: 'בחופש' }])
    expect(screen.getByLabelText('הערה למנהל (לא חובה)')).toHaveValue('בחופש')
    expect(screen.getByRole('button', { name: 'שלח שוב' })).toBeDisabled()
    expect(screen.queryByLabelText('מחכה לך')).not.toBeInTheDocument()
  })

  it('the next week, and ✓ in every shift not marked, in all the weeks', async () => {
    const { user } = open({ round, mine: null })
    await screen.findByRole('table')
    await user.click(cell(opening))
    await user.click(cell(opening))
    await user.click(screen.getByRole('button', { name: '✓ בכל המשמרות שלא סימנתי' }))
    expect(cell(opening)).toHaveAccessibleName(`${opening}: מעדיף`)
    expect(cell('ראשון 3.1, סגירה 17:00-23:00')).toHaveAccessibleName(/: זמין$/)
    await user.click(screen.getByRole('radio', { name: '10.1–12.1' }))
    const second = screen.getByRole('table', { name: 'השבוע 10.1–12.1' })
    expect(within(second).getAllByRole('columnheader')).toHaveLength(4)
    // One shift on that Sunday: no double to approve
    expect(screen.queryByLabelText('מוכן לכפולה, ראשון 10.1')).not.toBeInTheDocument()
    expect(cell('ראשון 10.1, פתיחה 12:00-17:00')).toHaveAccessibleName(/: זמין$/)
    expect(screen.queryByText(/לא סומנו/)).not.toBeInTheDocument()
  })

  it('a double only on a day with more than one shift, sent with the day', async () => {
    const { server, user } = open({ round, mine: null })
    await screen.findByRole('table')
    expect(screen.queryByLabelText('מוכן לכפולה, שלישי 5.1')).not.toBeInTheDocument()
    await user.click(screen.getByLabelText('מוכן לכפולה, שני 4.1'))
    server.answer('PUT /api/my/round', { status: 200, body: sent })
    await user.click(screen.getByRole('button', { name: 'שלח למנהל' }))
    expect(sentBodies(server)).toEqual([{ answers: [], days: [{ date: '2027-01-04', double: true }] }])
  })

  it('hours for a day: more than one, not sent while one is not whole, and sent as they are', async () => {
    const { server, user } = open({ round, mine: null })
    await screen.findByRole('table')
    await user.click(screen.getByRole('button', { name: 'שעות, רביעי 6.1' }))
    await user.click(screen.getByRole('button', { name: 'הוסף שעות' }))
    await user.click(screen.getByRole('button', { name: 'הוסף שעות' }))
    const time = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
    time('מ־, שעות 1, רביעי 6.1', '12:00')
    time('עד, שעות 1, רביעי 6.1', '15:30')
    time('מ־, שעות 2, רביעי 6.1', '17:30')
    expect(screen.getByText('בשעות של רביעי 6.1 חסרה שעת התחלה או סוף.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'שלח למנהל' })).toBeDisabled()
    time('עד, שעות 2, רביעי 6.1', '00:00')
    expect(screen.getByRole('button', { name: 'שעות, רביעי 6.1: 2' })).toHaveTextContent('◐ 2')

    server.answer('PUT /api/my/round', { status: 200, body: sent })
    await user.click(screen.getByRole('button', { name: 'שלח למנהל' }))
    expect(sentBodies(server)).toEqual([
      { answers: [], days: [{ date: '2027-01-06', hours: ['12:00-15:30', '17:30-00:00'] }] },
    ])
  })

  it('the same hours twice on a day: said, and not sent', async () => {
    const { server, user } = open({ round, mine: null })
    await screen.findByRole('table')
    await user.click(screen.getByRole('button', { name: 'שעות, רביעי 6.1' }))
    for (const n of [1, 2]) {
      await user.click(screen.getByRole('button', { name: 'הוסף שעות' }))
      fireEvent.change(screen.getByLabelText(`מ־, שעות ${n}, רביעי 6.1`), { target: { value: '08:00' } })
      fireEvent.change(screen.getByLabelText(`עד, שעות ${n}, רביעי 6.1`), { target: { value: '12:00' } })
    }
    expect(screen.getByText('ברביעי 6.1 אותן שעות פעמיים.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'שלח למנהל' })).toBeDisabled()
    // Erased, the day says nothing more, and is not sent
    await user.click(screen.getByRole('button', { name: 'מחק שעות 2, רביעי 6.1' }))
    await user.click(screen.getByRole('button', { name: 'מחק שעות 1, רביעי 6.1' }))
    expect(screen.getByRole('button', { name: 'שעות, רביעי 6.1' })).toHaveTextContent('+')
    server.answer('PUT /api/my/round', { status: 200, body: sent })
    await user.click(screen.getByRole('button', { name: 'שלח למנהל' }))
    expect(sentBodies(server)).toEqual([{ answers: [], days: [] }])
  })

  it('four hours in a day at most', async () => {
    const { user } = open({ round, mine: null })
    await screen.findByRole('table')
    await user.click(screen.getByRole('button', { name: 'שעות, רביעי 6.1' }))
    for (let i = 0; i < 4; i++) await user.click(screen.getByRole('button', { name: 'הוסף שעות' }))
    expect(screen.getByRole('button', { name: 'הוסף שעות' })).toBeDisabled()
  })

  it('a shift of the same name with other hours on one day: the row has no hours, the cell has its own', async () => {
    const friday = { id: '0108-M', date: '2027-01-08', time: '08:00-13:00', name: 'פתיחה' }
    open({ round: { ...round, shifts: [...shifts, friday] }, mine: null })
    const table = await screen.findByRole('table', { name: 'השבוע 3.1–9.1' })
    expect(within(table).getAllByRole('rowheader')[0]).toHaveTextContent(/^פתיחה$/)
    expect(cell('שישי 8.1, פתיחה 08:00-13:00')).toHaveTextContent('08:00-13:00')
    expect(cell(opening)).toHaveTextContent('12:00-17:00')
  })

  it('sent before: what they sent, the shifts tab first, and a change waits for "send again"', async () => {
    const { user } = open({ round, mine: sent })
    expect(await screen.findByRole('tab', { name: 'המשמרות שלי', selected: true })).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: /הזמינות שלי/ }))
    expect(cell(opening)).toHaveAccessibleName(`${opening}: מעדיף`)
    expect(screen.getByLabelText('מוכן לכפולה, ראשון 3.1')).toBeChecked()
    expect(screen.getByRole('button', { name: 'שעות, ראשון 3.1: 1' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'שלח שוב' })).toBeDisabled()
    await user.click(screen.getByLabelText('מוכן לכפולה, ראשון 3.1'))
    expect(screen.getByText(/יש שינויים שעוד לא נשלחו/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'שלח שוב' })).toBeEnabled()
  })

  it('a change only in the note waits for "send again" too', async () => {
    const { user } = open({ round, mine: sent })
    await user.click(await screen.findByRole('tab', { name: /הזמינות שלי/ }))
    await user.type(screen.getByLabelText('הערה למנהל (לא חובה)'), ' בשבוע הראשון')
    expect(screen.getByText(/יש שינויים שעוד לא נשלחו/)).toBeInTheDocument()
  })

  it('closed while they worked: said, and nothing is lost on the screen', async () => {
    const { server, user } = open({ round, mine: null })
    await screen.findByRole('table')
    await user.click(cell(opening))
    server.answer('PUT /api/my/round', { status: 409, body: { error: 'roundClosed', message: 'closed' } })
    await user.click(screen.getByRole('button', { name: 'שלח למנהל' }))
    expect(await screen.findByText(/ההגשה נסגרה/)).toBeInTheDocument()
    expect(cell(opening)).toHaveAccessibleName(`${opening}: זמין`)
  })

  it('a closed round: what they sent, day by day, to read only', async () => {
    const { user } = open({ round: { ...round, open: false }, mine: sent })
    await user.click(await screen.findByRole('tab', { name: /הזמינות שלי/ }))
    expect(screen.getByText('ההגשה לתקופה 3.1 – 12.1 נסגרה.')).toBeInTheDocument()
    const what = within(screen.getByRole('list', { name: 'מה ששלחת' })).getAllByRole('listitem')
    expect(what.map((li) => li.textContent)).toEqual([
      'ראשון 3.1: פתיחה ★ · כפולה · שעות 18:00-22:00',
      'שני 4.1: פתיחה ✓',
      'ראשון 10.1: לא סימנת',
    ])
    expect(screen.queryByRole('button', { name: /שלח/ })).not.toBeInTheDocument()
  })

  it('no round yet: said', async () => {
    const { user } = open({ round: null, mine: null })
    await user.click(await screen.findByRole('tab', { name: /הזמינות שלי/ }))
    expect(screen.getByText(/אין כרגע הגשה פתוחה/)).toBeInTheDocument()
  })
})

describe('with no connection (7.5)', () => {
  // Before the week of the shift, so that it is not folded
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-05T10:00:00'), toFake: ['Date'] }))
  afterEach(() => vi.useRealTimers())

  const mine: MyShifts = {
    schedule: { fileName: 'december', rank: 1, period: { start: '2026-12-06', end: '2026-12-12' } },
    inProblem: true,
    shifts: [{ shift: 'SUN-M', date: '2026-12-06', time: '08:00-16:00', role: null, preferred: false, double: false }],
    summary: { shifts: 1, minutes: 480, weeks: [{ start: '2026-12-06', end: '2026-12-12', shifts: 1 }] },
  }

  it('the shifts they saw are kept on the phone', async () => {
    open({ round: null, mine: null }, mine)
    await screen.findByRole('list', { name: 'השבוע 6.12–12.12' })
    expect(offlineShifts()).toMatchObject({ me: asEmployee.me, shifts: mine })
  })

  it('the app opens with no server: the kept shifts, said to be from then, and "try again"', async () => {
    keepForOffline(asEmployee.me, mine, new Date(2026, 11, 14, 15, 30))
    const server = fakeServer()
    server.answer('GET /api/me', 'unreachable')
    const user = userEvent.setup()
    renderApp('/', { auth: null })
    expect(await screen.findByText('אין חיבור לשרת')).toBeInTheDocument()
    expect(screen.getByText(/אלה המשמרות שלך כפי שנראו ב־14.12 15:30/)).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'השבוע 6.12–12.12' })).toHaveTextContent('ראשון 6.12')
    expect(screen.getByText('Yossi C')).toBeInTheDocument()

    server.answer('GET /api/me', { status: 200, body: asEmployee.me })
    server.answer('GET /api/my/shifts', { status: 200, body: mine })
    server.answer('GET /api/my/round', { status: 200, body: { round: null, mine: null } })
    await user.click(screen.getByRole('button', { name: 'נסה שוב' }))
    expect(await screen.findByRole('tab', { name: 'המשמרות שלי' })).toBeInTheDocument()
    expect(screen.queryByText('אין חיבור לשרת')).not.toBeInTheDocument()
  })

  it('no server and nothing kept: as before', async () => {
    fakeServer().answer('GET /api/me', 'unreachable')
    renderApp('/', { auth: null })
    expect(await screen.findByText(/אין חיבור לשרת. האם הוא רץ/)).toBeInTheDocument()
  })

  it('signing out deletes what was kept', async () => {
    const { server, user } = open({ round: null, mine: null }, mine)
    await screen.findByRole('list', { name: 'השבוע 6.12–12.12' })
    server.answer('POST /api/auth/logout', { status: 204 })
    await user.click(screen.getByRole('button', { name: 'יציאה' }))
    expect(offlineShifts()).toBeNull()
  })

  it('a server that says no one is signed in deletes it too', async () => {
    keepForOffline(asEmployee.me, mine)
    fakeServer().answer('GET /api/me', { status: 401, body: { error: 'notSignedIn', message: '' } })
    renderApp('/', { auth: null })
    expect(await screen.findByRole('heading', { name: 'כניסה' })).toBeInTheDocument()
    expect(offlineShifts()).toBeNull()
  })

  it("the connection goes while the app is open: their kept shifts; not another person's", async () => {
    keepForOffline(asEmployee.me, mine)
    const server = fakeServer()
    server.answer('GET /api/my/shifts', 'unreachable')
    server.answer('GET /api/my/round', 'unreachable')
    renderApp('/', { auth: asEmployee })
    expect(await screen.findByText(/אלה המשמרות שלך כפי שנראו ב־/)).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'השבוע 6.12–12.12' })).toBeInTheDocument()
  })

  it("another person's kept shifts are not shown", async () => {
    keepForOffline({ ...asEmployee.me, person: { ...asEmployee.me.person, id: 99 } }, mine)
    const server = fakeServer()
    server.answer('GET /api/my/shifts', 'unreachable')
    server.answer('GET /api/my/round', 'unreachable')
    renderApp('/', { auth: asEmployee })
    expect(await screen.findAllByText(/אין חיבור|השרת/)).not.toHaveLength(0)
    expect(screen.queryByText(/כפי שנראו/)).not.toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'השבוע 6.12–12.12' })).not.toBeInTheDocument()
  })
})
