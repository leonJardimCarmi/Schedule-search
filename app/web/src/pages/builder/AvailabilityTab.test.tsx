import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Draft } from '../../problem/draft.ts'
import { readDraft, saveDraft } from '../../problem/draftStorage.ts'
import { fakeServer } from '../../test/fakeServer.ts'
import { renderApp } from '../../test/render.tsx'

/** The availability tab, for a week that starts on Sunday 6.12.2026 */
function openAvailability(employees: Draft['employees'] = [{ id: 101, name: 'Dana' }, { id: 102, name: 'Avi' }]) {
  saveDraft({ draft: { period: { start: '2026-12-06', end: '2026-12-12' }, employees, shifts: [] }, fileName: null })
  fakeServer().answer('GET /api/runs/current', { status: 404, body: { error: 'noRun', message: '' } })
  const user = userEvent.setup()
  renderApp('/build/availability')
  return user
}

const dana = () => readDraft()!.draft.employees[0]

describe('the availability tab', () => {
  it('a click paints a whole day, and a second click clears it', async () => {
    const user = openAvailability()
    await user.click(await screen.findByRole('button', { name: 'Dana, ראשון 6.12: לא ידוע' }))
    expect(screen.getByRole('button', { name: 'Dana, ראשון 6.12: זמין' })).toHaveTextContent('✓')
    expect(dana().availability).toEqual([{ date: '2026-12-06', type: 'available' }])

    await user.click(screen.getByRole('button', { name: 'Dana, ראשון 6.12: זמין' }))
    expect(dana()).toStrictEqual({ id: 101, name: 'Dana' })
  })

  it('another brush, and the whole period at once', async () => {
    const user = openAvailability()
    await user.click(await screen.findByRole('radio', { name: /מעדיף/ }))
    await user.click(screen.getByRole('button', { name: 'Avi: מעדיף בכל התקופה' }))
    expect(readDraft()!.draft.employees[1].availability).toHaveLength(7)
    const row = screen.getByRole('button', { name: 'Avi: מעדיף בכל התקופה' }).closest('tr')!
    expect(within(row).getAllByText('★')).toHaveLength(7)
    expect(within(row).getByText('7')).toBeInTheDocument() // days Avi may work

    await user.click(screen.getByRole('radio', { name: /לא זמין/ }))
    await user.click(screen.getByRole('button', { name: 'Avi, שבת 12.12: מעדיף' }))
    expect(within(row).getByText('6')).toBeInTheDocument()
  })

  it('hours and a double, in the lines of one day', async () => {
    const user = openAvailability()
    await user.click(await screen.findByRole('radio', { name: /שעות/ }))
    await user.click(screen.getByRole('button', { name: 'Dana, שני 7.12: לא ידוע' }))
    expect(screen.getByText('Dana · שני 7.12')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'הוסף שורה' }))
    const from = screen.getByLabelText('מ־, שורה 1')
    await user.clear(from)
    await user.type(from, '10:00')
    await user.click(screen.getByRole('checkbox', { name: 'מאשר כפולה' }))
    expect(dana().availability).toEqual([{ date: '2026-12-07', type: 'available', time: '10:00-16:00', double: true }])
    expect(screen.getByRole('button', { name: 'Dana, שני 7.12: לפי שעות' })).toHaveTextContent('◐')

    await user.click(screen.getByRole('checkbox', { name: 'כל היום' }))
    expect(dana().availability).toEqual([{ date: '2026-12-07', type: 'available', double: true }])
  })

  it('an employee with no day to work, and lines outside the period: said', async () => {
    const user = openAvailability([
      { id: 101, name: 'Dana', availability: [{ date: '2026-11-30', type: 'available' }] },
    ])
    expect(await screen.findByText('עובדים בלי אף יום זמין')).toBeInTheDocument()
    expect(screen.getByText(/Dana: המנוע לא ישבץ אותם/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'מחק אותן' }))
    expect(dana()).toStrictEqual({ id: 101, name: 'Dana' })
    expect(screen.queryByText(/שורות זמינות מחוץ לתקופה/)).not.toBeInTheDocument()
  })

  it('no employees yet: says where to add them', async () => {
    openAvailability([])
    expect(await screen.findByText('קודם צריך עובדים (בלשונית "עובדים").')).toBeInTheDocument()
  })
})
