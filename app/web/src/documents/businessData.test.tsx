// The business's work in its account (step 6.4): a new business starts
// empty, the café is an example only, and what was not saved is said.
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { InUse } from '../load/inUse.ts'
import { CAFE_IN_USE, renderApp } from '../test/render.tsx'
import { memoryStore } from './store.ts'

describe('a new business', () => {
  it('has no schedule: says so, and offers to build one or to see an example', async () => {
    renderApp('/', { documents: {} })
    expect(await screen.findByRole('heading', { name: 'עוד אין סידור' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'לבניית סידור' })).toHaveAttribute('href', '/build')
    expect(screen.queryByText('cafe_december.result.json')).not.toBeInTheDocument()
  })

  it('the example is shown, said to be one, and never saved in the account', async () => {
    const user = userEvent.setup()
    const { store } = renderApp('/', { documents: {} })
    await user.click(await screen.findByRole('button', { name: 'הצג דוגמה' }))
    expect(await screen.findByRole('heading', { name: 'סידור 1 מתוך 5' })).toBeInTheDocument()
    expect(screen.getByText('זו דוגמה')).toBeInTheDocument()

    // Choosing in the example: shown, not saved
    await user.click(screen.getByRole('link', { name: 'לבחירה' }))
    await user.click(await screen.findByRole('link', { name: /סידור 2/ }))
    await user.click(await screen.findByRole('button', { name: 'השתמש בסידור הזה' }))
    expect(await screen.findByRole('heading', { name: 'סידור 2 מתוך 5' })).toBeInTheDocument()
    expect(store.documents.has('inUse')).toBe(false)

    await user.click(screen.getByRole('button', { name: 'סגור את הדוגמה' }))
    expect(await screen.findByRole('heading', { name: 'עוד אין סידור' })).toBeInTheDocument()
  })
})

describe('saving', () => {
  it('someone else saved in the meantime: said, nothing of theirs is overwritten, and theirs can be loaded', async () => {
    const user = userEvent.setup()
    const { store } = renderApp('/schedules/3')
    await screen.findByRole('button', { name: 'השתמש בסידור הזה' })
    // Another manager chose schedule 4 after this page was opened
    store.saveFromElsewhere('inUse', { ...CAFE_IN_USE, chosenRank: 4 })

    await user.click(screen.getByRole('button', { name: 'השתמש בסידור הזה' }))
    expect(await screen.findByText(/מישהו אחר שמר שינוי בסידור שבשימוש/)).toBeInTheDocument()
    expect((store.documents.get('inUse')?.content as InUse | undefined)?.chosenRank).toBe(4)

    await user.click(screen.getByRole('button', { name: 'טען את הגרסה השמורה' }))
    expect(await screen.findByRole('heading', { name: 'סידור 4 מתוך 5' })).toBeInTheDocument()
    expect(screen.queryByText(/מישהו אחר שמר/)).not.toBeInTheDocument()
  })

  it('no connection: said, the change stays on the screen, and it is saved with the next change', async () => {
    const user = userEvent.setup()
    const { store } = renderApp('/schedules/3')
    await screen.findByRole('button', { name: 'השתמש בסידור הזה' })
    const save = store.save
    store.save = () => Promise.reject(new Error('no network'))

    await user.click(screen.getByRole('button', { name: 'השתמש בסידור הזה' }))
    expect(await screen.findByText(/הסידור שבשימוש: לא נשמר, אין חיבור לשרת/)).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'סידור 3 מתוך 5' })).toBeInTheDocument()

    store.save = save
    await user.click(screen.getByRole('link', { name: 'להחלפה' }))
    await user.click(await screen.findByRole('link', { name: /סידור 2/ }))
    await user.click(await screen.findByRole('button', { name: 'השתמש בסידור הזה' }))
    await waitFor(() => expect((store.documents.get('inUse')?.content as InUse | undefined)?.chosenRank).toBe(2))
    expect(screen.queryByText(/לא נשמר/)).not.toBeInTheDocument()
  })

  it('the work cannot be loaded: said, with a way to try again', async () => {
    const store = memoryStore()
    const load = store.load
    let reachable = false
    store.load = (kind) => (reachable ? load(kind) : Promise.reject(new Error('no network')))
    renderApp('/', { store })
    const retry = await screen.findByRole('button', { name: 'נסה שוב' })
    expect(screen.getByText('לא הצלחנו לטעון את העבודה של העסק מהשרת.')).toBeInTheDocument()

    reachable = true
    await userEvent.setup().click(retry)
    expect(await screen.findByRole('heading', { name: 'עוד אין סידור' })).toBeInTheDocument()
  })
})
