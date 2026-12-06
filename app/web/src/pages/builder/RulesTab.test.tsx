import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { readDraft, saveDraft } from '../../problem/draftStorage.ts'
import { fakeServer } from '../../test/fakeServer.ts'
import { renderApp } from '../../test/render.tsx'

function openRules() {
  saveDraft({ draft: { period: { start: '2026-12-01', end: '2026-12-31' }, employees: [], shifts: [] }, fileName: null })
  fakeServer().answer('GET /api/runs/current', { status: 404, body: { error: 'noRun', message: '' } })
  const user = userEvent.setup()
  renderApp('/build/rules')
  return user
}

const draft = () => readDraft()!.draft

describe('the rules tab', () => {
  it('an empty field shows the engine default, and is left out of the file', async () => {
    openRules()
    expect(await screen.findByLabelText('מנוחה בין רצפי עבודה')).toHaveAttribute('placeholder', '10 (ברירת מחדל)')
    expect(screen.getByLabelText('ימי עבודה ברצף, לכל היותר')).toHaveAttribute('placeholder', 'בלי גבול')
    expect(screen.getByLabelText('משקל, אנשים שחסרים מתחת לרצוי')).toHaveAttribute('placeholder', '10 (ברירת מחדל)')
    expect(draft()).not.toHaveProperty('rules')
  })

  it('a rule and a weight that are set go into the file; a weight of 0 turns the rule off', async () => {
    const user = openRules()
    await user.type(await screen.findByLabelText('מנוחה בין רצפי עבודה'), '12')
    await user.type(screen.getByLabelText('משקל, חוסר שוויון במספר המשמרות'), '0')
    expect(draft().rules).toEqual({ minRestHours: 12 })
    expect(draft().weights).toEqual({ fairness: 0 })
    expect(screen.getAllByText('כבוי')).toHaveLength(2) // fairness, and fewer-trips, which is off by default
  })

  it('the night window, and what does not fit together', async () => {
    const user = openRules()
    const from = await screen.findByLabelText('חלון הלילה, מ־')
    expect(from).toHaveValue('22:00')
    await user.clear(from)
    await user.type(from, '23:00')
    expect(draft().rules).toEqual({ nightWindow: '23:00-06:00' })

    await user.type(screen.getByLabelText('כפולה, לכל היותר'), '8')
    expect(screen.getByText('קצר מהגבול שבו רצף נחשב כפולה')).toBeInTheDocument()
  })

  it('everything back to the defaults at once', async () => {
    const user = openRules()
    await user.type(await screen.findByLabelText('מנוחה בין רצפי עבודה'), '12')
    await user.click(screen.getByRole('button', { name: 'הכול לברירות המחדל' }))
    expect(draft()).toStrictEqual({ period: { start: '2026-12-01', end: '2026-12-31' }, employees: [], shifts: [] })
    expect(screen.getByLabelText('מנוחה בין רצפי עבודה')).toHaveValue('')
  })
})
