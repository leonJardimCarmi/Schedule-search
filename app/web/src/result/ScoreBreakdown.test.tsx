// The score breakdown (step 2.3), against the console's score lines of the
// best schedule: "  below-wanted  Soft  2 x  10 =  20  ..." and
// "  fewer-trips  Soft  off (weight 0)", for the café and the example week.
import { screen, within } from '@testing-library/react'
import { checkResult, type Schedule, type ScheduleSearchResult } from '@schedule-search/shared'
import { describe, expect, it } from 'vitest'
import cafeJson from '../../../../contract/examples/cafe_december.result.json'
import weekJson from '../../../../contract/examples/example_week.result.json'
import weekConsole from '../../../../tests/golden/expected/08_week_mindiff1.out?raw'
import consoleGrid from './fixtures/cafe_december.grid.txt?raw'
import { render } from '../test/render.tsx'
import { ScoreBreakdown } from './ScoreBreakdown.tsx'

function example(json: unknown): ScheduleSearchResult {
  const check = checkResult(json)
  if (!check.ok) throw new Error('an example does not match the contract')
  return check.result
}

const levels: Record<string, string> = { Medium: 'בינוני', Soft: 'רך' }

/** The console's score lines, each as the web table writes it: level,
 *  violations, weight, penalty; or the level and "off" */
function consoleRules(consoleText: string): string[][] {
  const lines = consoleText.split('\n')
  const start = lines.findIndex((line) => line.startsWith('Score (lower is better)')) + 1
  const rows: string[][] = []
  for (const line of lines.slice(start)) {
    const on = line.match(/^ {2}(\S+) +(Medium|Soft) +(\d+) x +(\d+) = +(\d+) /)
    const off = line.match(/^ {2}(\S+) +(Medium|Soft) +off \(weight 0\)$/)
    if (on) rows.push([on[1], levels[on[2]], on[3], on[4], on[5]])
    else if (off) rows.push([off[1], levels[off[2]], 'כבוי (משקל 0)'])
    else break
  }
  return rows
}

function webRules(schedule: Schedule): string[][] {
  const table = screen.getByRole('table', { name: 'פירוט הציון' })
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row, i) => [
      schedule.rules[i].name, // the console writes the rule's name, the web its Hebrew words
      ...[...row.querySelectorAll('td')].map((cell) => cell.textContent ?? ''),
    ])
}

describe('ScoreBreakdown, against the console', () => {
  it.each([
    ['the café', example(cafeJson), consoleGrid],
    ['the example week', example(weekJson), weekConsole],
  ] as const)('%s: the same rules, violations, weights and penalties', (_, result, text) => {
    const best = result.schedules[0]
    render(<ScoreBreakdown schedule={best} />)
    const expected = consoleRules(text)
    expect(expected).toHaveLength(8)
    expect(webRules(best)).toEqual(expected)
  })

  it('the score in the title', () => {
    render(<ScoreBreakdown schedule={example(cafeJson).schedules[0]} />)
    expect(screen.getByRole('heading', { name: 'הציון: בינוני 4 · רך 585' })).toBeInTheDocument()
  })
})

describe('ScoreBreakdown, words', () => {
  it('a known rule in Hebrew', () => {
    render(<ScoreBreakdown schedule={example(weekJson).schedules[0]} />)
    expect(screen.getByRole('rowheader', { name: 'אנשים שחסרים מתחת לרצוי' })).toBeInTheDocument()
    expect(screen.queryByText(/person missing/)).not.toBeInTheDocument()
  })

  it('a rule the app does not know yet: the description from the contract', () => {
    const schedule = structuredClone(example(weekJson).schedules[0])
    schedule.rules.push({
      name: 'new-rule',
      level: 'soft',
      violations: 1,
      weight: 2,
      penalty: 2,
      description: 'something new the engine counts',
    })
    render(<ScoreBreakdown schedule={schedule} />)
    expect(screen.getByRole('rowheader', { name: 'something new the engine counts' })).toBeInTheDocument()
  })
})
