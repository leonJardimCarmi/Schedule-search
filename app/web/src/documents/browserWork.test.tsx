// The work kept in the browser before accounts (step 6.4c): offered once,
// moved only where the account has nothing of its kind, and then removed
// from the browser whatever the answer.
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { HandMade } from '../manual/handMade.ts'
import { newDraft } from '../problem/draft.ts'
import type { StoredDraft } from '../problem/draftStorage.ts'
import { emptyTemplate } from '../problem/template.ts'
import { fakeServer } from '../test/fakeServer.ts'
import { renderApp, TEST_ME } from '../test/render.tsx'

const draft: StoredDraft = {
  draft: {
    ...newDraft(new Date(2026, 11, 3)),
    employees: [
      { id: 1, name: 'Dana' },
      { id: 2, name: 'Avi' },
    ],
  },
  fileName: 'my_problem.json',
}
const template = emptyTemplate()
const handMade: HandMade = { assignments: { 'MON-M': [1] }, from: null, fileName: null }

function keepInBrowser(work: { draft?: object; template?: object; handMade?: object; chosen?: string }) {
  const set = (key: string, value: unknown) =>
    window.localStorage.setItem(`schedule-search:${key}`, JSON.stringify(value))
  if (work.draft) set('draft', work.draft)
  if (work.template) set('week-template', work.template)
  if (work.handMade) set('hand-made', work.handMade)
  if (work.chosen) window.localStorage.setItem('schedule-search:chosen:cafe_december.result.json', work.chosen)
}

const browserKeys = () =>
  Array.from({ length: window.localStorage.length }, (_, i) => window.localStorage.key(i)).filter((key) =>
    key?.startsWith('schedule-search:'),
  )

describe('work kept in the browser', () => {
  it('is offered, with what it holds; moved, it is in the account, and gone from the browser', async () => {
    keepInBrowser({ draft, template, handMade, chosen: '3' })
    const user = userEvent.setup()
    const { store } = renderApp('/', { documents: {} })

    const dialog = await screen.findByRole('dialog', { name: 'עבודה ששמורה בדפדפן הזה' })
    expect(dialog).toHaveTextContent('בעיה: 2 עובדים, 0 משמרות')
    expect(dialog).toHaveTextContent('השבוע הרגיל')
    expect(dialog).toHaveTextContent('סידור ידני')
    await user.click(screen.getByRole('button', { name: 'להעביר לחשבון' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(store.documents.get('template')?.content).toEqual(template))
    expect(store.documents.get('draft')?.content).toEqual(draft)
    expect(store.documents.get('handMade')?.content).toEqual(handMade)
    expect(browserKeys()).toEqual([])
  })

  it('not moved: the account stays empty, and the browser is cleared all the same', async () => {
    keepInBrowser({ draft })
    const user = userEvent.setup()
    const { store } = renderApp('/', { documents: {} })
    await user.click(await screen.findByRole('button', { name: 'לא, למחוק' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(store.documents.size).toBe(0)
    expect(browserKeys()).toEqual([])
  })

  it('only what the account does not have is offered: nothing in it is overwritten', async () => {
    const mine = { ...draft, fileName: 'the_account_problem.json' }
    keepInBrowser({ draft, handMade })
    const user = userEvent.setup()
    const { store } = renderApp('/', { documents: { draft: mine } })

    const dialog = await screen.findByRole('dialog')
    expect(dialog).not.toHaveTextContent('בעיה:')
    expect(dialog).toHaveTextContent('סידור ידני')
    await user.click(screen.getByRole('button', { name: 'להעביר לחשבון' }))
    await waitFor(() => expect(store.documents.get('handMade')?.content).toEqual(handMade))
    expect(store.documents.get('draft')?.content).toEqual(mine)
  })

  it('the account has all of it already: nothing is asked, and the browser is cleared', async () => {
    keepInBrowser({ draft, chosen: '2' })
    renderApp('/', { documents: { draft } })
    await screen.findByRole('heading', { name: 'עוד אין סידור' })
    await waitFor(() => expect(browserKeys()).toEqual([]))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('what cannot be read is not offered, and is removed', async () => {
    window.localStorage.setItem('schedule-search:draft', '{ broken')
    renderApp('/', { documents: {} })
    await screen.findByRole('heading', { name: 'עוד אין סידור' })
    await waitFor(() => expect(browserKeys()).toEqual([]))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('an employee is not asked, and the browser keeps it for the manager', async () => {
    keepInBrowser({ draft })
    fakeServer().answer('GET /api/my/shifts', { status: 200, body: { schedule: null, inProblem: false, shifts: [] } })
    renderApp('/', { documents: {}, auth: { status: 'signedIn', me: { ...TEST_ME, role: 'employee' } } })
    // An employee has an app of their own (6.6)
    await screen.findByRole('heading', { name: 'המשמרות שלי' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(browserKeys()).toEqual(['schedule-search:draft'])
  })

  it('nothing in the browser: nothing is asked', async () => {
    renderApp('/', { documents: {} })
    await screen.findByRole('heading', { name: 'עוד אין סידור' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
