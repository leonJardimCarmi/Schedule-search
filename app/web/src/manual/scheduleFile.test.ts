import { describe, expect, it } from 'vitest'
import week from '../../../../data/example_week.json'
import type { Draft } from '../problem/draft.ts'
import { readScheduleFile } from './scheduleFile.ts'

const draft = week as Draft
const dana = draft.employees.find((e) => e.id === 104)!.name

describe('a schedule file', () => {
  it('employees by id or by full name (D51): names become ids', async () => {
    const text = JSON.stringify({ assignments: { 'SUN-M': [101, dana], 'SUN-E': [] } })
    expect(await readScheduleFile(text, 'mine.json', draft)).toEqual({
      ok: true,
      handMade: { assignments: { 'SUN-M': [101, 104], 'SUN-E': [] }, from: null, fileName: 'mine.json' },
    })
  })

  it('a name the problem does not have', async () => {
    const text = JSON.stringify({ assignments: { 'SUN-M': ['Nobody Here'] } })
    expect(await readScheduleFile(text, 'x.json', draft)).toEqual({
      ok: false,
      kind: 'unknownNames',
      names: ['Nobody Here'],
    })
  })

  it('not JSON, and not a schedule of the contract', async () => {
    expect(await readScheduleFile('{', 'x.json', draft)).toEqual({ ok: false, kind: 'notJson' })
    expect(await readScheduleFile('{ "SUN-M": [101] }', 'x.json', draft)).toMatchObject({ ok: false, kind: 'invalid' })
  })
})
