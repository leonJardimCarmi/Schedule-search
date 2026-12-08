import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeServer } from '../../test/fakeServer.ts'
import { renderApp, reopenNext } from '../../test/render.tsx'
import cafeProblemText from '../../../../../data/cafe_december.json?raw'
import cafeResultText from '../../../../../contract/examples/cafe_december.result.json?raw'

const noRun = { status: 404, body: { error: 'noRun', message: 'no search was started yet' } }

/** The app at a tab of "בניית סידור" */
function openBuild(path = '/build/period') {
  fakeServer().answer('GET /api/runs/current', noRun)
  const user = userEvent.setup()
  const app = renderApp(path)
  return { user, ...app }
}

async function openProblemFile(user: ReturnType<typeof userEvent.setup>, text: string, name: string) {
  await user.upload(await screen.findByLabelText('קובץ בעיה'), new File([text], name))
}

afterEach(() => vi.restoreAllMocks())

describe('the period', () => {
  it('a new problem is for a month, and the dates can be changed', async () => {
    const { user } = openBuild()
    const first = await screen.findByLabelText('היום הראשון')
    await user.clear(first)
    await user.type(first, '2026-12-01')
    const last = screen.getByLabelText('היום האחרון')
    await user.clear(last)
    await user.type(last, '2026-12-14')
    expect(screen.getByText('1.12.2026 – 14.12.2026 · 14 ימים')).toBeInTheDocument()
  })

  it('the last day before the first is said, next to the field', async () => {
    const { user } = openBuild()
    const last = await screen.findByLabelText('היום האחרון')
    await user.clear(last)
    await user.type(last, '2000-01-01')
    expect(screen.getByText('היום האחרון לפני הראשון')).toBeInTheDocument()
  })
})

describe('the problem stays', () => {
  it('after the app is closed and opened again (it is kept in the account)', async () => {
    const first = openBuild()
    const last = await screen.findByLabelText('היום האחרון')
    await first.user.clear(last)
    await first.user.type(last, '2027-01-10')
    first.unmount()

    reopenNext()
    openBuild()
    expect(await screen.findByLabelText('היום האחרון')).toHaveValue('2027-01-10')
  })

  it('from tab to tab', async () => {
    const { user } = openBuild()
    await openProblemFile(user, cafeProblemText, 'cafe_december.json')
    await user.click(screen.getByRole('tab', { name: 'חיפוש' }))
    expect(await screen.findByText(/12 עובדים · 88 משמרות/)).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'תקופה' }))
    expect(screen.getByLabelText('היום הראשון')).toHaveValue('2026-12-02')
  })
})

describe('opening, saving and starting over', () => {
  it('opens a problem file: its period, and the name it came from', async () => {
    const { user } = openBuild()
    await openProblemFile(user, cafeProblemText, 'cafe_december.json')
    expect(await screen.findByLabelText('היום הראשון')).toHaveValue('2026-12-02')
    expect(screen.getByText('cafe_december.json')).toBeInTheDocument()
  })

  it('a result file is not a problem: why, with the places, and the problem stays as it was', async () => {
    const { user } = openBuild()
    const before = (await screen.findByLabelText<HTMLInputElement>('היום הראשון')).value
    await openProblemFile(user, cafeResultText, 'cafe_december.result.json')
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('לא נפתח: cafe_december.result.json')
    expect(alert).toHaveTextContent("/: must have required property 'period'")
    expect(screen.getByLabelText('היום הראשון')).toHaveValue(before)
  })

  it('a file that is not JSON', async () => {
    const { user } = openBuild()
    await openProblemFile(user, '{ "period": ', 'broken.json')
    expect(await screen.findByRole('alert')).toHaveTextContent('הקובץ הוא לא JSON תקין.')
  })

  it('saves the problem as a file, with the name it was opened from', async () => {
    const { user } = openBuild()
    await openProblemFile(user, cafeProblemText, 'cafe_december.json')
    await screen.findByText('cafe_december.json')
    let saved: Blob | undefined
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      saved = blob as Blob
      return 'blob:problem'
    })
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe('cafe_december.json')
    })

    await user.click(screen.getByRole('button', { name: 'שמור כקובץ' }))
    expect(click).toHaveBeenCalledOnce()
    expect(JSON.parse(await saved!.text())).toEqual(JSON.parse(cafeProblemText))
  })

  it('a new problem only after saying yes', async () => {
    const { user } = openBuild()
    await openProblemFile(user, cafeProblemText, 'cafe_december.json')
    await user.click(await screen.findByRole('button', { name: 'בעיה חדשה' }))
    await user.click(screen.getByRole('button', { name: 'ביטול' }))
    expect(screen.getByLabelText('היום הראשון')).toHaveValue('2026-12-02')

    await user.click(screen.getByRole('button', { name: 'בעיה חדשה' }))
    expect(screen.getByText('למחוק את הבעיה הנוכחית?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'כן, בעיה חדשה' }))
    expect(screen.getByLabelText('היום הראשון')).not.toHaveValue('2026-12-02')
    expect(screen.queryByText('cafe_december.json')).not.toBeInTheDocument()
  })

  it('the tabs are addresses: /build opens the first one', async () => {
    const { router } = openBuild('/build')
    await screen.findByLabelText('היום הראשון')
    expect(router.state.location.pathname).toBe('/build/period')
    expect(within(screen.getByRole('tablist')).getByRole('tab', { name: 'תקופה' })).toHaveAttribute('aria-selected', 'true')
  })
})
