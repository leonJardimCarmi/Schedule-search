import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import weekCheckText from '../manual/fixtures/week_check.result.json?raw'
import { renderApp } from '../test/render.tsx'

/** Opens the engine's check of a hand-made week (--check, manual/fixtures) as the result file */
async function openCheck(path = '/') {
  const user = userEvent.setup()
  const app = renderApp(path)
  await screen.findByText('cafe_december.result.json')
  await user.upload(screen.getByLabelText('קובץ תוצאה'), new File([weekCheckText], 'week_check.result.json'))
  await screen.findByText('week_check.result.json')
  return { user, ...app }
}

const weekCheck = JSON.parse(weekCheckText)
const name = (id: number): string => weekCheck.problem.employees.find((e: { id: number }) => e.id === id).name

describe('a hand-made schedule as the schedule in use (5.6)', () => {
  it('the main page shows it, with its violations, its score, and ✗ in the table', async () => {
    await openCheck()
    expect(screen.getByRole('heading', { name: 'הסידור הידני' })).toBeInTheDocument()
    expect(screen.getByText(/סידור ידני, שנבדק מול החוקים/)).toBeInTheDocument()
    expect(screen.getByText(/נבדק מול החוקים · ציון בינוני 0 · רך 26/)).toBeInTheDocument()
    expect((await screen.findByText('הפרה אחת')).closest('[role="alert"]')).toHaveTextContent(
      `${name(102)} ב־MON-M: מנוחה קצרה מדי בין רצפי עבודה`,
    )
    // The table: Avi in Monday's morning is marked, and the legend says what ✗ is
    expect(screen.getAllByLabelText('עובר על חוק')).toHaveLength(1)
    expect(screen.getByLabelText('מקרא')).toHaveTextContent('עובר על חוק')
  })

  it('the schedules page says there are no schedules of the engine in it', async () => {
    const { user } = await openCheck()
    await user.click(screen.getByRole('link', { name: 'סידורים' }))
    expect(await screen.findByText(/יש סידור ידני שנבדק/)).toBeInTheDocument()
  })
})
