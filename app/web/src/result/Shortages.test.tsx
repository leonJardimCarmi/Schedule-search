// The shifts that cannot be staffed (step 2.6): the same facts as the
// console's "Shifts that cannot be fully staffed" lines of the café (one of
// each reason), in Hebrew sentences, on the main page and each schedule's page.
import { screen, within } from '@testing-library/react'
import { checkResult, type Shortage, type ScheduleSearchResult } from '@schedule-search/shared'
import { describe, expect, it } from 'vitest'
import cafeJson from '../../../../contract/examples/cafe_december.result.json'
import weekJson from '../../../../contract/examples/example_week.result.json'
import consoleGrid from './fixtures/cafe_december.grid.txt?raw'
import { render, renderApp } from '../test/render.tsx'
import { shortageReason } from './shortageText.ts'
import { Shortages } from './Shortages.tsx'

function example(json: unknown): ScheduleSearchResult {
  const check = checkResult(json)
  if (!check.ok) throw new Error('an example does not match the contract')
  return check.result
}
const cafe = example(cafeJson)

/** "  1215-X 2026-12-15 17:00-23:00  needs 3, can get 2: 5 available, but
 *  only 2 with role 'waiter'" → the contract's fields */
function consoleShortages(): Shortage[] {
  const lines = consoleGrid.split('\n')
  const start = lines.indexOf('Shifts that cannot be fully staffed (fill them by hand)') + 1
  const rows: Shortage[] = []
  for (const line of lines.slice(start)) {
    const m = line.match(/^ {2}(\S+) +\S+ \S+ {2}needs (\d+), can get (\d+): (.+)$/)
    if (!m) break
    const [, shift, needed, candidates, why] = m
    const base = { shift, needed: Number(needed), candidates: Number(candidates) }
    const role = why.match(/^(\d+) available, but only \d+ with role '.+'$/)
    const few = why.match(/^only (\d+) available$/)
    if (why === 'nobody is available at this time')
      rows.push({ ...base, available: 0, reason: 'nobodyAvailable' })
    else if (role) rows.push({ ...base, available: Number(role[1]), reason: 'missingRole' })
    else if (few) rows.push({ ...base, available: Number(few[1]), reason: 'tooFewAvailable' })
    else throw new Error(`an unknown reason in the console: ${why}`)
  }
  return rows
}

function webRows(): string[][] {
  const table = screen.getByRole('table', { name: 'החורים' })
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => [...row.querySelectorAll('td')].map((cell) => cell.textContent ?? ''))
}

describe('Shortages', () => {
  it('the contract has the same shortages as the console, in the same order', () => {
    const fromConsole = consoleShortages()
    expect(fromConsole).toHaveLength(4)
    expect(cafe.shortages).toEqual(fromConsole)
  })

  it('every shortage of the café in Hebrew, one of each reason', () => {
    render(<Shortages result={cafe} />)
    expect(webRows()).toEqual([
      ['שבת 12.12.2026', '22:30-06:30guard', 'צריך 1, אפשר לשבץ 0', '2 זמינים, אבל אף אחד מהם לא בתפקיד guard'],
      ['שלישי 15.12.2026', '17:00-23:00waiter', 'צריך 3, אפשר לשבץ 2', '5 זמינים, אבל רק 2 מהם בתפקיד waiter'],
      ['שישי 18.12.2026', '07:00-13:00', 'צריך 1, אפשר לשבץ 0', 'אף אחד לא זמין בשעות האלה'],
      ['שבת 19.12.2026', '06:30-14:30', 'צריך 2, אפשר לשבץ 1', 'רק אחד זמין'],
    ])
    expect(screen.getByText('4 משמרות שאי אפשר לאייש עד המינימום')).toBeInTheDocument()
  })

  it('nothing when every shift can be staffed (the example week)', () => {
    render(<Shortages result={example(weekJson)} />)
    expect(screen.queryByRole('table', { name: 'החורים' })).not.toBeInTheDocument()
  })

  it.each(['/', '/schedules/2'])('shown on %s', async (path) => {
    renderApp(path)
    expect(await screen.findByRole('table', { name: 'החורים' })).toBeInTheDocument()
  })
})

describe('shortageReason, the Hebrew forms', () => {
  const shortage = (reason: Shortage['reason'], available: number, candidates: number): Shortage => ({
    shift: 'S',
    needed: 3,
    available,
    candidates,
    reason,
  })

  it('one available, and some with the role', () => {
    expect(shortageReason(shortage('missingRole', 1, 0), 'guard')).toBe(
      'זמין אחד, אבל אף אחד מהם לא בתפקיד guard',
    )
    expect(shortageReason(shortage('missingRole', 4, 1), 'guard')).toBe(
      '4 זמינים, אבל רק 1 מהם בתפקיד guard',
    )
  })

  it('too few available', () => {
    expect(shortageReason(shortage('tooFewAvailable', 2, 2), undefined)).toBe('רק 2 זמינים')
  })
})
