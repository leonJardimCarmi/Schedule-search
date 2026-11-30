// The central check of stage 1 (APP_PLAN): the web table puts the same people,
// with the same marks (preferred, double, missing), in the same cells as the
// console's weekly table, for every week of the café.
import { screen, within } from '@testing-library/react'
import { checkResult, type ScheduleSearchResult } from '@schedule-search/shared'
import { describe, expect, it } from 'vitest'
import cafeJson from '../../../../contract/examples/cafe_december.result.json'
import consoleGrid from './fixtures/cafe_december.grid.txt?raw'
import { render } from '../test/render.tsx'
import { indexSchedule } from './scheduleIndex.ts'
import { shortNames } from './shortNames.ts'
import { WeekTable } from './WeekTable.tsx'

type Cells = string[][][] // [row][day] → the names in that cell

/** Reads the console's tables: the day columns start where "Sun 29/11"
 *  and the others start in the header line, and each row of the table is the
 *  lines between two dashed lines. A cell's lines are kept as printed:
 *  "Orly*", "Hen D", "! -1", "!! -1", "-". */
function parseConsoleGrid(text: string): Cells[] {
  const weeks: Cells[] = []
  const lines = text.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const starts = [...lines[i].matchAll(/(Sun|Mon|Tue|Wed|Thu|Fri|Sat) \d\d\/\d\d/g)].map(
      (m) => m.index,
    )
    if (starts.length !== 7) continue
    const week: Cells = []
    i += 2 // the header, then the first dashed line
    while (i < lines.length && !lines[i].startsWith('Week ')) {
      const row: string[][] = Array.from({ length: 7 }, () => [])
      for (; i < lines.length && !lines[i].startsWith('---'); i++) {
        for (let d = 0; d < 7; d++) {
          const text = lines[i].slice(starts[d], d < 6 ? starts[d + 1] : undefined).trim()
          if (text) row[d].push(text)
        }
      }
      week.push(row)
      i++ // the dashed line after the row
    }
    weeks.push(week)
  }
  return weeks
}

/** One line of a web cell, written the way the console writes it. */
function asConsoleLine(li: HTMLElement): string {
  const text = li.textContent ?? ''
  const missing = text.match(/^חסר(?:ים)? (\d+)/)
  if (missing) return (text.includes('מתחת למינימום') ? '!! -' : '! -') + missing[1]
  if (text === '—') return '-'
  const name = li.querySelector('bdi')?.textContent ?? ''
  const preferred = within(li).queryByRole('img', { name: 'מעדיף' }) ? '*' : ''
  const double = within(li).queryByText('כפולה') ? ' D' : ''
  return name + preferred + double
}

function webCells(): Cells {
  const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1) // after the header
  return rows.map((row) =>
    within(row)
      .getAllByRole('cell')
      .map((cell) => within(cell).queryAllByRole('listitem').map(asConsoleLine)),
  )
}

const check = checkResult(cafeJson)
if (!check.ok) throw new Error('the café example does not match the contract')
const cafe: ScheduleSearchResult = check.result
const problem = cafe.problem!
const layout = cafe.layout!
const index = indexSchedule(problem, cafe.schedules[0])
const names = shortNames(problem.employees)
const expected = parseConsoleGrid(consoleGrid)

describe('WeekTable, against the console (D42, D44)', () => {
  it('the console has the same weeks and rows as the layout', () => {
    expect(expected).toHaveLength(layout.weeks.length)
    for (const week of expected) expect(week).toHaveLength(layout.kinds.length)
  })

  it.each(layout.weeks.map((week, w) => [w + 1, week] as const))(
    'week %i: the same people and marks in the same cells',
    (number, week) => {
      render(<WeekTable week={week} kinds={layout.kinds} index={index} names={names} />)
      expect(webCells()).toEqual(expected[number - 1])
    },
  )

  it('shows every kind of shift, with its hours and role', () => {
    render(<WeekTable week={layout.weeks[1]} kinds={layout.kinds} index={index} names={names} />)
    const headers = within(screen.getByRole('table')).getAllByRole('rowheader')
    expect(headers.map((h) => h.textContent)).toEqual(
      layout.kinds.map((k) => k.time + (k.role ?? '')),
    )
  })

  it('days outside the period are dimmed and empty', () => {
    render(<WeekTable week={layout.weeks[0]} kinds={layout.kinds} index={index} names={names} />)
    const header = within(screen.getByRole('table')).getAllByRole('columnheader')
    // Week 1 starts on Sunday 29.11; the period starts on Wednesday 2.12
    expect(header[1].className).toMatch(/outside/)
    expect(header[4].className).not.toMatch(/outside/)
  })
})
