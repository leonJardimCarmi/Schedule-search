// How a schedule differs from the best (step 2.4): the changes table against
// the console's lines under each "Other good schedule", for the café and the
// example week, and the marks in the weekly table.
import { screen, within } from '@testing-library/react'
import { checkResult, type ScheduleSearchResult } from '@schedule-search/shared'
import { describe, expect, it } from 'vitest'
import cafeJson from '../../../../contract/examples/cafe_december.result.json'
import weekJson from '../../../../contract/examples/example_week.result.json'
import weekConsole from '../../../../tests/golden/expected/08_week_mindiff1.out?raw'
import consoleGrid from './fixtures/cafe_december.grid.txt?raw'
import { render } from '../test/render.tsx'
import { ChangesFromBest } from './ChangesFromBest.tsx'
import { dayName, formatDate } from './format.ts'
import { indexSchedule } from './scheduleIndex.ts'
import { shortNames } from './shortNames.ts'
import { WeekTable } from './WeekTable.tsx'

function example(json: unknown): ScheduleSearchResult {
  const check = checkResult(json)
  if (!check.ok) throw new Error('an example does not match the contract')
  return check.result
}
const cafe = example(cafeJson)
const week = example(weekJson)

/** The console's change lines of schedule #rank, as the web table writes
 *  them: "      1221-M  2026-12-21  out: Orly Segal  in: Tom Stern" */
function consoleChanges(text: string, result: ScheduleSearchResult, rank: number): string[][] {
  const lines = text.split('\n')
  const start = lines.findIndex((line) => line.startsWith(`  #${rank}  `)) + 1
  const shifts = new Map(result.problem!.shifts.map((s) => [s.id, s]))
  const rows: string[][] = []
  for (const line of lines.slice(start)) {
    const m = line.match(/^ {6}(\S+) +\S+(?: {2}out: (.+?))?(?: {2}in: (.+))?$/)
    if (!m) break
    const shift = shifts.get(m[1])!
    rows.push([
      `${dayName(shift.date)} ${formatDate(shift.date)}`,
      shift.time + (shift.role ?? ''),
      m[2] ?? '',
      m[3] ?? '',
    ])
  }
  return rows
}

function webChanges(): string[][] {
  const table = screen.getByRole('table', { name: 'לעומת סידור 1' })
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => [...row.querySelectorAll('td')].map((cell) => cell.textContent ?? ''))
}

describe('ChangesFromBest, against the console', () => {
  it.each(
    [
      ['the café', cafe, consoleGrid],
      ['the example week', week, weekConsole],
    ].flatMap(([name, result, text]) =>
      (result as ScheduleSearchResult).schedules
        .slice(1)
        .map((s) => [name, s.rank, result, text] as const),
    ),
  )('%s, schedule %i: every shift that differs, out and in', (_, rank, result, text) => {
    const r = result as ScheduleSearchResult
    const schedule = r.schedules[rank - 1]
    render(<ChangesFromBest problem={r.problem!} schedule={schedule} />)
    const expected = consoleChanges(text as string, r, rank)
    expect(expected.length).toBeGreaterThan(0)
    expect(webChanges()).toEqual(expected)
  })

  it('nothing for the best schedule itself', () => {
    render(<ChangesFromBest problem={cafe.problem!} schedule={cafe.schedules[0]} />)
    // Mantine adds <style> tags to the page, so look for what would be there
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.queryByText(/לעומת סידור 1/)).not.toBeInTheDocument()
  })

  it('the count in Hebrew', () => {
    render(<ChangesFromBest problem={cafe.problem!} schedule={cafe.schedules[2]} />)
    // Schedule 3 of the café: 5 assignments in 6 shifts
    expect(screen.getByText(/שונה מסידור 1/)).toHaveTextContent(
      'הסידור הזה שונה מסידור 1 ב־5 שיבוצים, ב־6 משמרות:',
    )
  })
})

describe('the weekly table marks the changes', () => {
  const names = shortNames(cafe.problem!.employees)
  const layout = cafe.layout!

  it.each(cafe.schedules.map((s) => [s.rank] as const))(
    'café schedule %i: the changed cells, and an "entered" tag per person who entered',
    (rank) => {
      const schedule = cafe.schedules[rank - 1]
      const index = indexSchedule(cafe.problem!, schedule)
      const changes = new Map((schedule.vsBest?.changes ?? []).map((c) => [c.shift, c]))
      for (const w of layout.weeks) {
        const { unmount } = render(
          <WeekTable week={w} kinds={layout.kinds} index={index} names={names} />,
        )
        const cells = w.cells.flat().filter((ids) => ids.some((id) => changes.has(id)))
        const entered = w.cells
          .flat(2)
          .reduce((sum, id) => sum + (changes.get(id)?.in.length ?? 0), 0)
        const table = screen.getByRole('table')
        expect(table.querySelectorAll('td[class*="changed"]')).toHaveLength(cells.length)
        expect(within(table).queryAllByText('נכנס')).toHaveLength(entered)
        unmount()
      }
    },
  )
})
