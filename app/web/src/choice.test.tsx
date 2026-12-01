// "Use this schedule" (step 2.5, A10, A11): the choice moves the main page to
// that schedule, stays after the app is opened again, is marked on the
// schedules page, and survives bad or unreachable storage.
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import weekText from '../../../contract/examples/example_week.result.json?raw'
import { renderApp } from './test/render.tsx'

const CAFE_KEY = 'schedule-search:chosen:cafe_december.result.json'

async function chooseOnItsPage(rank: number) {
  const user = userEvent.setup()
  const app = renderApp(`/schedules/${rank}`)
  await user.click(await screen.findByRole('button', { name: 'השתמש בסידור הזה' }))
  return app
}

afterEach(() => vi.restoreAllMocks())

describe('before a choice', () => {
  it('the main page shows the best schedule, and says nothing was chosen', async () => {
    renderApp('/')
    expect(await screen.findByRole('heading', { name: 'סידור 1 מתוך 5' })).toBeInTheDocument()
    expect(screen.getByText(/הטוב ביותר, עוד לא נבחר סידור/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'לבחירה' })).toHaveAttribute('href', '/schedules')
  })
})

describe('choosing a schedule', () => {
  it('goes to the main page, which shows the chosen schedule', async () => {
    const { router } = await chooseOnItsPage(3)
    expect(router.state.location.pathname).toBe('/')
    expect(await screen.findByRole('heading', { name: 'סידור 3 מתוך 5' })).toBeInTheDocument()
    expect(screen.getByText(/נבחר לשימוש/)).toBeInTheDocument()
    expect(window.localStorage.getItem(CAFE_KEY)).toBe('3')
  })

  it('stays when the app is opened again', async () => {
    const first = await chooseOnItsPage(3)
    await screen.findByRole('heading', { name: 'סידור 3 מתוך 5' })
    first.unmount()

    renderApp('/')
    expect(await screen.findByRole('heading', { name: 'סידור 3 מתוך 5' })).toBeInTheDocument()
  })

  it('is marked on the schedules page, and on its own page', async () => {
    window.localStorage.setItem(CAFE_KEY, '3')
    const { unmount } = renderApp('/schedules')
    const table = await screen.findByRole('table', { name: 'הסידורים בקובץ' })
    const marked = within(table).getAllByText('בשימוש')
    expect(marked).toHaveLength(1)
    expect(marked[0].closest('tr')).toHaveTextContent('סידור 3')
    unmount()

    renderApp('/schedules/3')
    expect(await screen.findByText('✓ זה הסידור שבשימוש')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'השתמש בסידור הזה' })).not.toBeInTheDocument()
  })

  it('choosing schedule 1 again is a choice too', async () => {
    window.localStorage.setItem(CAFE_KEY, '3')
    await chooseOnItsPage(1)
    expect(await screen.findByRole('heading', { name: 'סידור 1 מתוך 5' })).toBeInTheDocument()
    expect(screen.getByText(/נבחר לשימוש/)).toBeInTheDocument()
  })
})

describe('what was saved cannot be trusted', () => {
  it.each([
    ['a schedule this file does not have', '9'],
    ['not a number', 'abc'],
    ['zero', '0'],
  ])('%s: back to the best one', async (_, value) => {
    window.localStorage.setItem(CAFE_KEY, value)
    renderApp('/')
    expect(await screen.findByRole('heading', { name: 'סידור 1 מתוך 5' })).toBeInTheDocument()
    expect(screen.getByText(/עוד לא נבחר סידור/)).toBeInTheDocument()
  })

  it('storage that throws: the app still works, and the choice holds until closed', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage is off')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage is off')
    })
    await chooseOnItsPage(4)
    expect(await screen.findByRole('heading', { name: 'סידור 4 מתוך 5' })).toBeInTheDocument()
  })
})

describe('one choice per file', () => {
  it("the café's choice does not apply to another file", async () => {
    window.localStorage.setItem(CAFE_KEY, '3')
    const user = userEvent.setup()
    renderApp('/')
    await screen.findByRole('heading', { name: 'סידור 3 מתוך 5' })
    await user.upload(
      screen.getByLabelText('קובץ תוצאה'),
      new File([weekText], 'example_week.result.json'),
    )
    expect(await screen.findByRole('heading', { name: 'סידור 1 מתוך 5' })).toBeInTheDocument()
  })
})
