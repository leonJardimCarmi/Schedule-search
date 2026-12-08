// "Use this schedule" (step 2.5, A10, A11), kept in the business's account
// since step 6.4: the choice moves the main page to that schedule, stays
// after the app is opened again, is marked on the schedules page, and a
// choice that cannot be read falls back to the best schedule.
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import weekText from '../../../contract/examples/example_week.result.json?raw'
import type { InUse } from './load/inUse.ts'
import { CAFE_IN_USE, renderApp, reopenNext } from './test/render.tsx'

async function chooseOnItsPage(rank: number, inUse: object = CAFE_IN_USE) {
  const user = userEvent.setup()
  const app = renderApp(`/schedules/${rank}`, { documents: { inUse } })
  await user.click(await screen.findByRole('button', { name: 'השתמש בסידור הזה' }))
  return app
}

const chosenIn = (store: ReturnType<typeof renderApp>['store']) =>
  (store.documents.get('inUse')?.content as InUse | undefined)?.chosenRank

describe('before a choice', () => {
  it('the main page shows the best schedule, and says nothing was chosen', async () => {
    renderApp('/')
    expect(await screen.findByRole('heading', { name: 'סידור 1 מתוך 5' })).toBeInTheDocument()
    expect(screen.getByText(/הטוב ביותר, עוד לא נבחר סידור/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'לבחירה' })).toHaveAttribute('href', '/schedules')
  })
})

describe('choosing a schedule', () => {
  it('goes to the main page, which shows the chosen schedule, and is saved in the account', async () => {
    const { router, store } = await chooseOnItsPage(3)
    expect(router.state.location.pathname).toBe('/')
    expect(await screen.findByRole('heading', { name: 'סידור 3 מתוך 5' })).toBeInTheDocument()
    expect(screen.getByText(/נבחר לשימוש/)).toBeInTheDocument()
    expect(chosenIn(store)).toBe(3)
  })

  it('stays when the app is opened again', async () => {
    const first = await chooseOnItsPage(3)
    await screen.findByRole('heading', { name: 'סידור 3 מתוך 5' })
    first.unmount()

    reopenNext()
    renderApp('/')
    expect(await screen.findByRole('heading', { name: 'סידור 3 מתוך 5' })).toBeInTheDocument()
  })

  it('is marked on the schedules page, and on its own page', async () => {
    const documents = { inUse: { ...CAFE_IN_USE, chosenRank: 3 } }
    const { unmount } = renderApp('/schedules', { documents })
    const table = await screen.findByRole('table', { name: 'הסידורים בקובץ' })
    const marked = within(table).getAllByText('בשימוש')
    expect(marked).toHaveLength(1)
    expect(marked[0].closest('tr')).toHaveTextContent('סידור 3')
    unmount()

    renderApp('/schedules/3', { documents })
    expect(await screen.findByText('✓ זה הסידור שבשימוש')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'השתמש בסידור הזה' })).not.toBeInTheDocument()
  })

  it('choosing schedule 1 again is a choice too', async () => {
    const { store } = await chooseOnItsPage(1, { ...CAFE_IN_USE, chosenRank: 3 })
    expect(await screen.findByRole('heading', { name: 'סידור 1 מתוך 5' })).toBeInTheDocument()
    expect(screen.getByText(/נבחר לשימוש/)).toBeInTheDocument()
    expect(chosenIn(store)).toBe(1)
  })
})

describe('what was saved cannot be trusted', () => {
  it.each([
    ['a schedule this result does not have', 9],
    ['not a number', 'abc'],
    ['zero', 0],
  ])('%s: back to the best one, and the result stays', async (_, chosenRank) => {
    renderApp('/', { documents: { inUse: { ...CAFE_IN_USE, chosenRank } } })
    expect(await screen.findByRole('heading', { name: 'סידור 1 מתוך 5' })).toBeInTheDocument()
    expect(screen.getByText(/עוד לא נבחר סידור/)).toBeInTheDocument()
  })

  it('a result in use that is not a result of the contract: as if there were none', async () => {
    renderApp('/', { documents: { inUse: { ...CAFE_IN_USE, result: { schedules: 'many' } } } })
    expect(await screen.findByRole('heading', { name: 'עוד אין סידור' })).toBeInTheDocument()
  })
})

describe('one choice per result', () => {
  it('a result opened from a file is the one in use, and starts with no choice', async () => {
    const user = userEvent.setup()
    const { store } = renderApp('/', { documents: { inUse: { ...CAFE_IN_USE, chosenRank: 3 } } })
    await screen.findByRole('heading', { name: 'סידור 3 מתוך 5' })
    await user.upload(screen.getByLabelText('קובץ תוצאה'), new File([weekText], 'example_week.result.json'))
    expect(await screen.findByRole('heading', { name: 'סידור 1 מתוך 5' })).toBeInTheDocument()
    const saved = store.documents.get('inUse')?.content as InUse
    expect(saved.fileName).toBe('example_week.result.json')
    expect(saved.chosenRank).toBeNull()
  })

  it('a file that is not a result is shown with why, and not saved', async () => {
    const user = userEvent.setup()
    const { store } = renderApp('/')
    await screen.findByRole('heading', { name: 'סידור 1 מתוך 5' })
    await user.upload(screen.getByLabelText('קובץ תוצאה'), new File(['{ broken'], 'broken.json'))
    expect((await screen.findAllByText(/broken\.json/)).length).toBeGreaterThan(0)
    expect((store.documents.get('inUse')?.content as InUse | undefined)?.fileName).toBe('cafe_december.result.json')
  })
})
