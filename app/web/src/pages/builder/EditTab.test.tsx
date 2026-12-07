import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import cafeProblem from '../../../../../data/cafe_december.json'
import week from '../../../../../data/example_week.json'
import type { Draft } from '../../problem/draft.ts'
import { saveDraft } from '../../problem/draftStorage.ts'
import { readHandMade } from '../../manual/handMadeStorage.ts'
import { fakeServer, type FakeServer } from '../../test/fakeServer.ts'
import weekCheck from '../../manual/fixtures/week_check.result.json'
import weekExplain from '../../manual/fixtures/week_explain.result.json'
import { renderApp } from '../../test/render.tsx'

afterEach(() => vi.restoreAllMocks())

let server: FakeServer

/** The app with this problem being built, and the café result open (it opens by itself, A7).
 *  A check answers with the engine's check of the week (manual/fixtures). */
function open(path: string, problem: Draft = cafeProblem as Draft) {
  saveDraft({ draft: problem, fileName: 'cafe_december.json' })
  server = fakeServer()
  server.answer('GET /api/runs/current', { status: 404, body: { error: 'noRun', message: '' } })
  server.answer('POST /api/check', { status: 200, body: weekCheck })
  const user = userEvent.setup()
  return { user, ...renderApp(path) }
}

/** The schedules that were sent to be checked */
const checked = () =>
  server.requests.filter((r) => r.request === 'POST /api/check').map((r) => (r.body as { schedule: unknown }).schedule)

describe('the hand-made schedule', () => {
  it('starts from a schedule of the engine, and the tab "עריכה" shows it', async () => {
    const { user, router } = open('/schedules/2')
    await user.click(await screen.findByRole('button', { name: 'ערוך את הסידור הזה' }))
    expect(router.state.location.pathname).toBe('/build/edit')
    expect(await screen.findByText(/התחיל מסידור 2 של cafe_december\.result\.json\./)).toBeInTheDocument()
    expect(readHandMade()?.from).toEqual({ name: 'cafe_december.result.json', rank: 2 })
    expect(screen.queryByText('הסידור לא מתאים לבעיה')).not.toBeInTheDocument()
  })

  it('replacing one that exists only after saying yes', async () => {
    const { user } = open('/schedules/2')
    await user.click(await screen.findByRole('button', { name: 'ערוך את הסידור הזה' }))
    await user.click(screen.getByRole('link', { name: 'סידורים' }))
    await user.click(await screen.findByRole('link', { name: /סידור 3/ }))
    await user.click(await screen.findByRole('button', { name: 'ערוך את הסידור הזה' }))
    expect(screen.getByText('להחליף את הסידור הידני שכבר יש?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'כן, להחליף' }))
    expect(readHandMade()?.from?.rank).toBe(3)
  })

  it('a schedule of another problem: said', async () => {
    const { user } = open('/schedules/1', week as Draft)
    await user.click(await screen.findByRole('button', { name: 'ערוך את הסידור הזה' }))
    expect(await screen.findByText('הסידור לא מתאים לבעיה')).toBeInTheDocument()
    expect(screen.getByText(/משמרות שאין בבעיה: 1202-M/)).toBeInTheDocument()
  })

  it('saved as the engine schedule file: every shift of the problem', async () => {
    const { user } = open('/build/edit', week as Draft)
    await user.click(await screen.findByRole('button', { name: 'התחל מסידור ריק' }))
    let saved: Blob | undefined
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => ((saved = blob as Blob), 'blob:x'))
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    await user.click(screen.getByRole('button', { name: 'שמור את הסידור כקובץ' }))
    expect(JSON.parse(await saved!.text())).toEqual({
      assignments: Object.fromEntries(week.shifts.map((s) => [s.id, []])),
    })
  })

  it('opened from a schedule file, with names', async () => {
    const { user } = open('/build/edit', week as Draft)
    const dana = week.employees.find((e) => e.id === 104)!.name
    const text = JSON.stringify({ assignments: { 'SUN-M': [dana] } })
    await user.upload(await screen.findByLabelText('קובץ סידור'), new File([text], 'mine.json'))
    expect(await screen.findByText(/נפתח מ־mine\.json\. 1 שיבוצים\./)).toBeInTheDocument()
    expect(await screen.findByRole('group', { name: /^SUN-M/ })).toHaveTextContent(dana)
  })

  it('deleted only after saying yes', async () => {
    const { user } = open('/build/edit', week as Draft)
    await user.click(await screen.findByRole('button', { name: 'התחל מסידור ריק' }))
    await user.click(screen.getByRole('button', { name: 'מחק את הסידור הידני' }))
    await user.click(screen.getByRole('button', { name: 'כן, למחוק' }))
    expect(readHandMade()).toBeNull()
    expect(screen.getByText(/עוד אין סידור ידני/)).toBeInTheDocument()
  })
})

describe('changing the hand-made schedule (5.3), and the check after every change (5.4)', () => {
  /** The week, with the schedule of the fixture: Avi (102) in Monday's morning breaks the rest rule */
  async function openWeek() {
    const opened = open('/build/edit', week as Draft)
    const text = JSON.stringify({
      assignments: {
        'SUN-M': [104, 101],
        'SUN-E': [102],
        'SUN-N': [103],
        'MON-M': [101, 102],
        'MON-E': [104],
        'MON-N': [103],
        'TUE-M': [102],
        'TUE-E': [102],
      },
    })
    await opened.user.upload(await screen.findByLabelText('קובץ סידור'), new File([text], 'mine.json'))
    await screen.findByRole('group', { name: /^MON-M/ })
    return opened
  }
  const name = (id: number) => week.employees.find((e) => e.id === id)!.name

  it('the table is the engine layout, with its marks: who breaks a rule is marked ✗', async () => {
    await openWeek()
    const monday = screen.getByRole('group', { name: /^MON-M/ })
    expect(within(monday).getByText(name(102)).closest('li')).toHaveTextContent('✗')
    expect(within(monday).getByText(name(101)).closest('li')).not.toHaveTextContent('✗')
    expect(within(monday).getByLabelText('עובר על חוק')).toBeInTheDocument()
  })

  it('removing a person by its button, and the change is checked', async () => {
    const { user } = await openWeek()
    const before = checked().length
    await user.click(screen.getByRole('button', { name: `הסר את ${name(102)} מ־MON-M` }))
    expect(readHandMade()?.assignments['MON-M']).toEqual([101])
    await waitFor(() => expect(checked().length).toBe(before + 1))
    expect(checked().at(-1)).toMatchObject({ assignments: { 'MON-M': [101] } })
  })

  it('adding a person by the + menu', async () => {
    const { user } = await openWeek()
    await user.click(screen.getByRole('button', { name: 'הוסף עובד ל־SUN-E' }))
    await user.click(await screen.findByRole('menuitem', { name: name(103) }))
    expect(readHandMade()?.assignments['SUN-E']).toEqual([102, 103])
  })

  it('changes close together are checked once: the last one', async () => {
    const { user } = await openWeek()
    await waitFor(() => expect(checked().length).toBeGreaterThan(0))
    const before = checked().length
    await user.click(screen.getByRole('button', { name: `הסר את ${name(102)} מ־MON-M` }))
    await user.click(screen.getByRole('button', { name: `הסר את ${name(101)} מ־MON-M` }))
    await waitFor(() => expect(checked().length).toBe(before + 1))
    await new Promise((resolve) => setTimeout(resolve, 400))
    expect(checked().length).toBe(before + 1)
    expect(checked().at(-1)).toMatchObject({ assignments: { 'MON-M': [] } })
  })

  it('no server: the check says so, and the schedule is still there', async () => {
    open('/build/edit', week as Draft)
    server.answer('POST /api/check', 'unreachable')
    await userEvent.setup().click(await screen.findByRole('button', { name: 'התחל מסידור ריק' }))
    expect(await screen.findByText('הבדיקה לא הצליחה')).toBeInTheDocument()
    expect(screen.getByText(/אין חיבור לשרת/)).toBeInTheDocument()
  })
})

describe('the check (5.4)', () => {
  const name = (id: number) => week.employees.find((e) => e.id === id)!.name

  it('the violations in Hebrew, each with the engine detail, and the score', async () => {
    const opened = open('/build/edit', week as Draft)
    await opened.user.click(await screen.findByRole('button', { name: 'התחל מסידור ריק' }))
    const violations = (await screen.findByText('הפרה אחת')).closest('[role="alert"]')!
    expect(violations).toHaveTextContent(`${name(102)} ב־MON-M: מנוחה קצרה מדי בין רצפי עבודה`)
    expect(screen.getByText('only 8h of rest between SUN-E and MON-M, needs 10h')).toBeInTheDocument()
    const score = screen.getByRole('table', { name: 'הציון מול המנוע' })
    expect(within(score).getByText('בינוני 0 · רך 26')).toBeInTheDocument()
  })

  it('no violations: said', async () => {
    const opened = open('/build/edit', week as Draft)
    server.answer('POST /api/check', {
      status: 200,
      body: { ...weekCheck, manual: { ...weekCheck.manual, violations: [] } },
    })
    await opened.user.click(await screen.findByRole('button', { name: 'התחל מסידור ריק' }))
    expect(await screen.findByText(/הסידור עומד בכל החוקים הקשיחים/)).toBeInTheDocument()
  })

  it('next to the engine schedule it started from, while that result is open', async () => {
    const { user } = open('/schedules/1')
    await user.click(await screen.findByRole('button', { name: 'ערוך את הסידור הזה' }))
    const score = await screen.findByRole('table', { name: 'הציון מול המנוע' })
    expect(within(score).getByRole('columnheader', { name: 'סידור 1 של המנוע' })).toBeInTheDocument()
    expect(within(score).getByText('בינוני 4 · רך 585')).toBeInTheDocument() // the café's best (the check is the week's)
  })
})

describe('"למה לא?" (5.5)', () => {
  const name = (id: number) => week.employees.find((e) => e.id === id)!.name
  const asked = () => server.requests.filter((r) => r.request === 'POST /api/explain').map((r) => r.body)

  async function openEmpty() {
    const opened = open('/build/edit', week as Draft)
    server.answer('POST /api/explain', { status: 200, body: weekExplain })
    await opened.user.click(await screen.findByRole('button', { name: 'התחל מסידור ריק' }))
    await screen.findByRole('group', { name: /^MON-E/ })
    return opened
  }

  it('a name in the list and "?" in a shift ask the engine; every reason shows at once', async () => {
    const { user } = await openEmpty()
    await user.click(screen.getByRole('button', { name: `${name(102)}, לגרירה למשמרת` }))
    await user.click(screen.getByRole('button', { name: 'למה לא? MON-E' }))

    const answer = (await screen.findByText(`✗ ${name(102)} לא יכול לעבוד ב־MON-E`)).closest('[role="alert"]')!
    expect(answer).toHaveTextContent('לא זמין לכל המשמרת')
    expect(answer).toHaveTextContent('מנוחה קצרה מדי בין רצפי עבודה')
    expect(answer).toHaveTextContent('only 8h of rest between SUN-E and MON-M, needs 10h')
    expect(answer).toHaveTextContent('כפולה בלי אישור בזמינות, או ארוכה מדי')
    expect(answer).toHaveTextContent(`במשמרת עכשיו: ${name(104)}`)
    expect(asked().at(-1)).toMatchObject({
      employee: 102,
      shift: 'MON-E',
      schedule: { assignments: expect.any(Object) },
    })
  })

  it('a change to the schedule asks again: the answer belongs to the schedule on the screen', async () => {
    const { user } = await openEmpty()
    await user.click(screen.getByRole('button', { name: `${name(102)}, לגרירה למשמרת` }))
    await user.click(screen.getByRole('button', { name: 'למה לא? MON-E' }))
    await screen.findByText(`✗ ${name(102)} לא יכול לעבוד ב־MON-E`)
    const before = asked().length
    await user.click(screen.getByRole('button', { name: 'הוסף עובד ל־SUN-M' }))
    await user.click(await screen.findByRole('menuitem', { name: name(103) }))
    await waitFor(() => expect(asked().length).toBe(before + 1))
  })

  it('yes: said, with what the engine adds', async () => {
    const { user } = await openEmpty()
    server.answer('POST /api/explain', {
      status: 200,
      body: {
        ...weekExplain,
        explanation: { ...weekExplain.explanation, canWork: true, availability: 'preferred', rules: [] },
      },
    })
    await user.click(screen.getByRole('button', { name: `${name(102)}, לגרירה למשמרת` }))
    await user.click(screen.getByRole('button', { name: 'למה לא? MON-E' }))
    const answer = (await screen.findByText(`✓ ${name(102)} יכול לעבוד ב־MON-E`)).closest('[role="alert"]')!
    expect(answer).toHaveTextContent('★ הוא ביקש את המשמרת.')
  })
})

describe('"השתמש בסידור הזה" for the hand-made schedule (5.6)', () => {
  it('opens the check as the app result, and the main page shows the hand-made schedule', async () => {
    const { user, router } = open('/build/edit', week as Draft)
    await user.click(await screen.findByRole('button', { name: 'התחל מסידור ריק' }))
    const use = screen.getByRole('button', { name: 'השתמש בסידור הזה' })
    await waitFor(() => expect(use).toBeEnabled()) // once the check has answered
    await user.click(use)
    expect(router.state.location.pathname).toBe('/')
    expect(await screen.findByRole('heading', { name: 'הסידור הידני' })).toBeInTheDocument()
    expect(screen.getByText(/^cafe_december\.json · ידני · \d\d:\d\d$/)).toBeInTheDocument()
  })
})
