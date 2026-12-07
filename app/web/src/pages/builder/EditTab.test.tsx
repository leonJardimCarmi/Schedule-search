import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import cafeProblem from '../../../../../data/cafe_december.json'
import week from '../../../../../data/example_week.json'
import type { Draft } from '../../problem/draft.ts'
import { saveDraft } from '../../problem/draftStorage.ts'
import { readHandMade } from '../../manual/handMadeStorage.ts'
import { fakeServer } from '../../test/fakeServer.ts'
import { renderApp } from '../../test/render.tsx'

afterEach(() => vi.restoreAllMocks())

/** The app with this problem being built, and the café result open (it opens by itself, A7) */
function open(path: string, problem: Draft = cafeProblem as Draft) {
  saveDraft({ draft: problem, fileName: 'cafe_december.json' })
  fakeServer().answer('GET /api/runs/current', { status: 404, body: { error: 'noRun', message: '' } })
  const user = userEvent.setup()
  return { user, ...renderApp(path) }
}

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
    expect(screen.getByText(new RegExp(`SUN-M: ${dana}`))).toBeInTheDocument()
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
