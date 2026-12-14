import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { fakeServer } from '../../test/fakeServer.ts'
import { renderApp, reopenNext, savedDraft, savedTemplate, seedDraft } from '../../test/render.tsx'

/** The shifts tab, with a problem for the first week of December 2026 (Tuesday to Monday) */
function openShifts(shifts: NonNullable<ReturnType<typeof savedDraft>>['draft']['shifts'] = []) {
  seedDraft({ draft: { period: { start: '2026-12-01', end: '2026-12-07' }, employees: [], shifts }, fileName: null })
  fakeServer().answer('GET /api/runs/current', { status: 404, body: { error: 'noRun', message: '' } })
  const user = userEvent.setup()
  const app = renderApp('/build/shifts')
  return { user, ...app }
}

const make = 'בנה את משמרות התקופה מהשבוע הרגיל'

describe('the shifts tab', () => {
  it('a usual week, then the shifts of the period made from it', async () => {
    const { user } = openShifts()
    expect(await screen.findByRole('button', { name: make })).toBeDisabled()
    expect(screen.getByText('קודם צריך משמרות בשבוע הרגיל.')).toBeInTheDocument()

    await user.click(await screen.findByRole('button', { name: /התחל משלוש משמרות ביום/ }))
    await user.click(screen.getByRole('button', { name: make }))

    expect(screen.getByText(/^21 משמרות\./)).toBeInTheDocument()
    const shifts = savedDraft()!.draft.shifts
    expect(shifts.map((s) => s.id).slice(0, 4)).toEqual(['1201-M', '1201-E', '1201-N', '1202-M'])
  })

  it('the usual week is the manager own default: kept, and there for the next problem', async () => {
    const first = openShifts()
    await first.user.click(await screen.findByRole('button', { name: /התחל משלוש משמרות ביום/ }))
    // Friday (5) gets only a morning shift
    await first.user.click(screen.getByRole('radio', { name: /שישי/ }))
    await first.user.click(screen.getByRole('button', { name: 'מחק את שישי, N' }))
    await first.user.click(screen.getByRole('button', { name: 'מחק את שישי, E' }))
    expect(savedTemplate()?.days[5].map((s) => s.code)).toEqual(['M'])
    first.unmount()

    reopenNext()
    const second = openShifts()
    await second.user.click(await screen.findByRole('button', { name: make }))
    // Seven days, three shifts each, but Friday 4.12 has one
    expect(screen.getByText(/^19 משמרות\./)).toBeInTheDocument()
  })

  it('a name for a shift of the usual week: kept, an empty one is none, and the problem has none', async () => {
    const { user } = openShifts()
    await user.click(await screen.findByRole('button', { name: /התחל משלוש משמרות ביום/ }))
    const name = screen.getByLabelText('שם, ראשון, משמרת 1')
    expect(name).toHaveValue('בוקר')
    await user.clear(name)
    await user.type(name, 'פתיחה')
    await user.clear(screen.getByLabelText('שם, ראשון, משמרת 2'))
    expect(savedTemplate()?.days[0][0].name).toBe('פתיחה')
    expect(savedTemplate()?.days[0][1]).not.toHaveProperty('name')
    await user.click(screen.getByRole('button', { name: make }))
    expect(savedDraft()!.draft.shifts.some((s) => 'name' in s)).toBe(false)
  })

  it('a field to fix in the usual week: said next to it, and no shifts are made from it', async () => {
    const { user } = openShifts()
    await user.click(await screen.findByRole('button', { name: /התחל משלוש משמרות ביום/ }))
    const code = screen.getByLabelText('קוד, ראשון, משמרת 2')
    await user.clear(code)
    await user.type(code, 'M')
    expect(screen.getAllByText('הקוד כבר ביום הזה')).toHaveLength(2)
    expect(screen.getByRole('button', { name: make })).toBeDisabled()
    expect(screen.getByText('יש בשבוע הרגיל שדות לתיקון.')).toBeInTheDocument()
  })

  it('making them again replaces the shifts only after saying yes', async () => {
    const { user } = openShifts([{ id: '1201-X', date: '2026-12-01', time: '08:00-16:00', min: 1, wanted: 1 }])
    await user.click(await screen.findByRole('button', { name: /התחל משלוש משמרות ביום/ }))
    await user.click(screen.getByRole('button', { name: make }))
    expect(screen.getByText('להחליף את 1 המשמרות שכבר יש?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'ביטול' }))
    expect(savedDraft()!.draft.shifts).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: make }))
    await user.click(screen.getByRole('button', { name: 'כן, לבנות מחדש' }))
    expect(savedDraft()!.draft.shifts).toHaveLength(21)
  })

  it('a change to one shift of the period (a holiday): more people, and one more shift', async () => {
    const { user } = openShifts([
      { id: '1201-M', date: '2026-12-01', time: '07:00-15:00', min: 1, wanted: 1 },
      { id: '1202-M', date: '2026-12-02', time: '07:00-15:00', min: 1, wanted: 1 },
    ])
    await user.click(await screen.findByRole('button', { name: 'ערוך את 1.12' }))
    const wanted = screen.getByLabelText('רצוי, 1.12, 1201-M')
    await user.clear(wanted)
    await user.type(wanted, '3')
    await user.click(screen.getByRole('button', { name: 'הוסף משמרת ב־1.12' }))
    expect(savedDraft()!.draft.shifts).toEqual([
      { id: '1201-M', date: '2026-12-01', time: '07:00-15:00', min: 1, wanted: 3 },
      { id: '1201-X1', date: '2026-12-01', time: '08:00-16:00', min: 1, wanted: 1 },
      { id: '1202-M', date: '2026-12-02', time: '07:00-15:00', min: 1, wanted: 1 },
    ])
  })

  it('a count may be empty while it is typed, and goes back to its number if left empty', async () => {
    const { user } = openShifts([{ id: '1201-M', date: '2026-12-01', time: '07:00-15:00', min: 1, wanted: 2 }])
    await user.click(await screen.findByRole('button', { name: 'ערוך את 1.12' }))
    const wanted = screen.getByLabelText('רצוי, 1.12, 1201-M')
    await user.clear(wanted)
    expect(wanted).toHaveValue('')
    expect(savedDraft()!.draft.shifts[0].wanted).toBe(2) // the problem never holds an empty count
    await user.tab()
    expect(wanted).toHaveValue('2')
  })

  it('shifts outside the period (after it changed): said, and removed on request', async () => {
    const { user } = openShifts([
      { id: '1201-M', date: '2026-12-01', time: '07:00-15:00', min: 1, wanted: 1 },
      { id: '1215-M', date: '2026-12-15', time: '07:00-15:00', min: 1, wanted: 1 },
    ])
    expect(await screen.findByText('1 משמרות מחוץ לתקופה')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'מחק אותן' }))
    expect(savedDraft()!.draft.shifts.map((s) => s.id)).toEqual(['1201-M'])
    expect(screen.queryByText(/מחוץ לתקופה/)).not.toBeInTheDocument()
  })
})
