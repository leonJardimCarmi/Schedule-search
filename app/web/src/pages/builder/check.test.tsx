import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Draft } from '../../problem/draft.ts'
import { saveDraft } from '../../problem/draftStorage.ts'
import { fakeServer } from '../../test/fakeServer.ts'
import { renderApp } from '../../test/render.tsx'

const draft: Draft = {
  period: { start: '2026-12-06', end: '2026-12-07' },
  employees: [
    { id: 101, name: 'Dana', availability: [{ date: '2026-12-06', type: 'available' }] },
    { id: 102, name: '' },
  ],
  shifts: [{ id: '1206-M', date: '2026-12-06', time: '07:00-15:00', min: 1, wanted: 1 }],
}

/** The fake server of the test that runs now */
let server: ReturnType<typeof fakeServer>

function openSearch(problem: Draft) {
  saveDraft({ draft: problem, fileName: null })
  server = fakeServer()
  server.answer('GET /api/runs/current', { status: 404, body: { error: 'noRun', message: '' } })
  const user = userEvent.setup()
  const app = renderApp('/build/run')
  return { user, ...app }
}

describe('the check before a search', () => {
  it('an error stops the search, and its link goes to the field to fix', async () => {
    const { user, router } = openSearch(draft)
    expect(await screen.findByText('צריך לתקן שגיאה אחת לפני החיפוש')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'התחל חיפוש' })).toBeDisabled()
    expect(screen.getByText(/שגיאה: לעובד 102 אין שם/)).toBeInTheDocument()
    // A warning too: 102 has no day to work
    expect(screen.getByText(/אזהרה: בלי אף יום זמין, ולא ישובצו: עובד 102/)).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'לתיקון ב"עובדים"' }))
    expect(router.state.location.pathname).toBe('/build/employees')
    expect(screen.getByLabelText('שם, עובד 102')).toHaveFocus()

    await user.type(screen.getByLabelText('שם, עובד 102'), 'Avi')
    await user.click(screen.getByRole('tab', { name: 'חיפוש' }))
    expect(await screen.findByText('אפשר לחפש, אבל כדאי לבדוק:')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'התחל חיפוש' })).toBeEnabled()
  })

  it('each tab shows how many errors it has', async () => {
    openSearch({ ...draft, shifts: [] })
    const tabs = await screen.findByRole('tablist')
    const marked = within(tabs).getAllByLabelText('שגיאה אחת').map((badge) => badge.closest('[role="tab"]')?.textContent)
    expect(marked).toEqual(['עובדים1', 'משמרות1']) // a name is missing; there are no shifts
  })

  it('a good problem: said, and the search may start', async () => {
    openSearch({ ...draft, employees: [draft.employees[0]] })
    expect(await screen.findByText('✓ הבעיה תקינה. אפשר לחפש.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'התחל חיפוש' })).toBeEnabled()
  })

  it('the schema finds what the tabs do not: said with its path', async () => {
    // A role that is an empty text: the tabs never write one, but a file may have it
    openSearch({ ...draft, employees: [draft.employees[0]], shifts: [{ ...draft.shifts[0], role: '' }] })
    expect(await screen.findByText(/לא תואם לחוזה: \/shifts\/0\/role/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'התחל חיפוש' })).toBeDisabled()
  })
})

describe('when there is no schedule', () => {
  it('says what in the problem may explain it', async () => {
    // A double of at most 1 hour: nobody can work the 8-hour shift
    const { user } = openSearch({ ...draft, employees: [draft.employees[0]], rules: { doubleAboveHours: 1, maxDoubleHours: 1 } })
    server.answer('POST /api/runs', { status: 201, body: { id: 'run-1' } })
    await user.click(await screen.findByRole('button', { name: 'התחל חיפוש' }))
    server.answer('GET /api/runs/current/result', {
      status: 200,
      body: { formatVersion: 1, run: { status: 'noSchedule', exitCode: 2 }, schedules: [], diagnostics: [] },
    })
    await waitFor(() => expect(server.openStreams()).toBe(1))
    server.end({ outcome: 'result' })
    expect(await screen.findByText('בבעיה יש דברים שעשויים להסביר את זה:')).toBeInTheDocument()
    expect(screen.getAllByText(/משמרת אחת ארוכה מ"כפולה, לכל היותר" \(1 שעות\)/).length).toBeGreaterThan(0)
  })
})
