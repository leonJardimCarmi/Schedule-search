// The whole period per employee, against the console's "Whole period, per
// employee" lines of the café, and the "below minimum" mark (not in the café).
import { screen, within } from '@testing-library/react'
import { checkResult, type ScheduleSearchResult } from '@schedule-search/shared'
import { describe, expect, it } from 'vitest'
import cafeJson from '../../../../contract/examples/cafe_december.result.json'
import consoleGrid from './fixtures/cafe_december.grid.txt?raw'
import { render } from '../test/render.tsx'
import { PeriodSummary } from './PeriodSummary.tsx'

const check = checkResult(cafeJson)
if (!check.ok) throw new Error('the café example does not match the contract')
const cafe: ScheduleSearchResult = check.result

/** "  Michal Avrahami    13 shifts  104 h" → ["Michal Avrahami", 13, 104] */
function consoleRows() {
  const lines = consoleGrid.split('\n')
  const start = lines.indexOf('Whole period, per employee') + 1
  return lines
    .slice(start)
    .map((line) => line.match(/^ {2}(.+?) +(\d+) shifts +(\d+) h(?: {2}\(below minimum (\d+)\))?$/))
    .filter((m) => m !== null)
    .map((m) => ({ name: m[1], shifts: Number(m[2]), hours: Number(m[3]) }))
}

function webRows(): string[][] {
  const table = screen.getByRole('table', { name: 'כל התקופה, לכל עובד' })
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => [...row.querySelectorAll('th, td')].map((cell) => cell.textContent ?? ''))
}

describe('PeriodSummary', () => {
  it('the same shifts and hours per employee as the console', () => {
    render(<PeriodSummary problem={cafe.problem!} schedule={cafe.schedules[0]} />)
    const expected = consoleRows()
    expect(expected).toHaveLength(cafe.problem!.employees.length)
    // The console drops the minutes; the web keeps them, so compare whole hours
    expect(
      webRows().map(([name, shifts, hours]) => ({
        name,
        shifts: Number(shifts),
        hours: Number(hours.split(':')[0]),
      })),
    ).toEqual(expected)
  })

  it('the fairness of the console', () => {
    render(<PeriodSummary problem={cafe.problem!} schedule={cafe.schedules[0]} />)
    const fairness = consoleGrid.match(/Fairness: (\d+)/)![1]
    expect(screen.getByText(new RegExp(`הוגנות: ${fairness}`))).toBeInTheDocument()
  })

  it('no fairness line when the rule is off', () => {
    const schedule = structuredClone(cafe.schedules[0])
    schedule.rules.find((r) => r.name === 'fairness')!.weight = 0
    render(<PeriodSummary problem={cafe.problem!} schedule={schedule} />)
    expect(screen.queryByText(/הוגנות/)).not.toBeInTheDocument()
  })

  it('marks an employee below their minShifts', () => {
    const schedule = structuredClone(cafe.schedules[0])
    schedule.employees[2].belowMinShifts = 10
    render(<PeriodSummary problem={cafe.problem!} schedule={schedule} />)
    const rows = webRows()
    expect(rows[2][3]).toBe('פחות מהמינימום שלו (10)')
    expect(rows.filter((row) => row[3] !== '')).toHaveLength(1)
  })
})
