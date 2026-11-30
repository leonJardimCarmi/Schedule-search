// Moving between weeks (1.4), and each week's summary against the console's
// two lines after that week: "Week 1: 17 shifts, 13 full, 4 below wanted"
// and "Shifts this week: Michal 2, Yoav 1, ...".
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { checkResult } from '@schedule-search/shared'
import { describe, expect, it } from 'vitest'
import cafeJson from '../../../../contract/examples/cafe_december.result.json'
import consoleGrid from './fixtures/cafe_december.grid.txt?raw'
import { render } from '../test/render.tsx'
import { ScheduleView } from './ScheduleView.tsx'
import { weekLine } from './format.ts'

const check = checkResult(cafeJson)
if (!check.ok) throw new Error('the café example does not match the contract')
const cafe = check.result

/** The console's summary lines, one pair per week. "Shifts this week" goes
 *  on to a second line when it is long. */
function consoleSummaries() {
  const lines = consoleGrid.split('\n')
  const weeks: { counts: Record<string, number>; perEmployee: string }[] = []
  lines.forEach((line, i) => {
    const counts = line.match(/^Week \d+: (.*)$/)
    if (!counts) return
    const parts = Object.fromEntries(
      counts[1].split(', ').map((part) => {
        const [, n, what] = part.match(/^(\d+) (.*)$/)!
        return [what, Number(n)]
      }),
    )
    let perEmployee = lines[i + 1].replace('Shifts this week: ', '')
    for (let j = i + 2; lines[j]?.startsWith(' '); j++) perEmployee += ' ' + lines[j].trim()
    weeks.push({ counts: parts, perEmployee: perEmployee.trim() })
  })
  return weeks
}

describe('ScheduleView', () => {
  it('a tab per week, the first one open', () => {
    render(<ScheduleView result={cafe} schedule={cafe.schedules[0]} />)
    const tabs = screen.getAllByRole('tab')
    expect(tabs).toHaveLength(cafe.layout!.weeks.length)
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true')
    // Only the open week is drawn: its table, and the whole period's
    expect(screen.getAllByRole('table')).toHaveLength(2)
    expect(screen.getByRole('table', { name: 'כל התקופה, לכל עובד' })).toBeInTheDocument()
  })

  it('a click on a tab shows that week', async () => {
    const user = userEvent.setup()
    render(<ScheduleView result={cafe} schedule={cafe.schedules[0]} />)
    await user.click(screen.getByRole('tab', { name: /שבוע 3/ }))
    expect(screen.getByRole('heading', { name: /שבוע 3 · 13\.12\.2026/ })).toBeInTheDocument()
  })

  it.each(consoleSummaries().map((week, w) => [w + 1, week] as const))(
    'week %i: the same summary as the console',
    async (number, expected) => {
      const user = userEvent.setup()
      render(<ScheduleView result={cafe} schedule={cafe.schedules[0]} />)
      await user.click(screen.getByRole('tab', { name: new RegExp(`שבוע ${number}`) }))
      const summary = screen.getByLabelText('סיכום השבוע')

      const counts = expected.counts
      expect(within(summary).getByText(/משמרות ·/)).toHaveTextContent(
        weekLine({
          shifts: counts.shifts,
          full: counts.full,
          belowWanted: counts['below wanted'] ?? 0,
          belowMin: counts['below min'] ?? 0,
          perEmployee: [],
        }),
      )
      // "Michal 2, Yoav 1, ..." from the web, in the contract's order
      const web = within(summary)
        .getAllByRole('listitem')
        .map((li) => li.textContent)
      expect(web.join(', ')).toBe(expected.perEmployee)
    },
  )
})
