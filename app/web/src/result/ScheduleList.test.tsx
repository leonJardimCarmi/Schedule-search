// The list of schedules (step 2.2), against the console's score line and
// its "Other good schedules" lines: the café (five equal scores) and the
// example week (five different ones).
import { screen, within } from '@testing-library/react'
import { checkResult, type ScheduleSearchResult } from '@schedule-search/shared'
import { describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router'
import cafeJson from '../../../../contract/examples/cafe_december.result.json'
import weekJson from '../../../../contract/examples/example_week.result.json'
import consoleGrid from './fixtures/cafe_december.grid.txt?raw'
// The engine's own golden output of the example week with --min-diff 1, the
// command that made example_week.result.json: five different scores
import weekConsole from '../../../../tests/golden/expected/08_week_mindiff1.out?raw'
import { render } from '../test/render.tsx'
import { ScheduleList } from './ScheduleList.tsx'

function example(json: unknown): ScheduleSearchResult {
  const check = checkResult(json)
  if (!check.ok) throw new Error('an example does not match the contract')
  return check.result
}
const cafe = example(cafeJson)
const week = example(weekJson)

/** From the console: the best score, then "#2  Medium 4, Soft 585  (+0), 3
 *  assignments differ from #1" for each other schedule. */
function consoleSchedules(consoleText: string) {
  const best = consoleText.match(/^Score \(lower is better\): Medium (\d+), Soft (\d+)$/m)!
  const rows = [{ rank: 1, medium: Number(best[1]), soft: Number(best[2]), plus: '', differ: '' }]
  for (const m of consoleText.matchAll(
    /^ {2}#(\d+) {2}Medium (\d+), Soft (\d+)(?: {2}\(\+(\d+)\))?, (\d+) assignments differ from #1$/gm,
  )) {
    rows.push({
      rank: Number(m[1]),
      medium: Number(m[2]),
      soft: Number(m[3]),
      plus: m[4] === undefined ? '' : `+${m[4]}`,
      differ: m[5],
    })
  }
  return rows
}

function webRows() {
  const table = screen.getByRole('table', { name: 'הסידורים בקובץ' })
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => [...row.querySelectorAll('th, td')].map((cell) => cell.textContent ?? ''))
}

const renderList = (result: ScheduleSearchResult) =>
  render(
    <MemoryRouter>
      <ScheduleList result={result} />
    </MemoryRouter>,
  )

describe('ScheduleList', () => {
  it.each([
    ['the café', cafe, consoleGrid],
    ['the example week', week, weekConsole],
  ] as const)('%s: the same schedules, scores and differences as the console', (_, result, text) => {
    renderList(result)
    const expected = consoleSchedules(text)
    expect(expected).toHaveLength(5)
    expect(webRows()).toEqual(
      expected.map((row) => [
        `סידור ${row.rank}` + (row.rank === 1 ? 'הטוב ביותר' : ''),
        `בינוני ${row.medium} · רך ${row.soft}`,
        row.plus,
        row.differ,
      ]),
    )
  })

  it('each schedule links to its own page', () => {
    renderList(cafe)
    const links = screen.getAllByRole('link', { name: /^סידור \d$/ })
    expect(links.map((a) => a.getAttribute('href'))).toEqual(
      cafe.schedules.map((s) => `/schedules/${s.rank}`),
    )
  })

  it('says that the search stopped early, and the rule of "different"', () => {
    renderList(cafe)
    expect(screen.getByText(/החיפוש נעצר לפני הסוף/)).toHaveTextContent(
      'כל שני סידורים ברשימה שונים זה מזה בלפחות 3 שיבוצים',
    )
  })

  it('"one assignment" in Hebrew, not "1 assignments" (the example week, --min-diff 1)', () => {
    renderList(week)
    expect(screen.getByText(/החיפוש בדק את כל האפשרויות/)).toHaveTextContent(
      'שונים זה מזה בלפחות שיבוץ אחד.',
    )
  })

  it('says when the best schedule is proven best', () => {
    renderList({ ...cafe, run: { ...cafe.run, complete: true } })
    expect(screen.getByText(/החיפוש בדק את כל האפשרויות/)).toBeInTheDocument()
  })

  it('a file without schedules', () => {
    renderList({ ...cafe, schedules: [] })
    expect(screen.getByText('אין סידורים בקובץ הזה.')).toBeInTheDocument()
  })
})
