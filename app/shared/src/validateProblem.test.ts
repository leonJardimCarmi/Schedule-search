import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { checkProblem, checkScheduleFile } from './validateProblem.ts'

const data = new URL('../../../data/', import.meta.url)
const read = (name: string): unknown => JSON.parse(readFileSync(new URL(name, data), 'utf8'))
// Every problem in data/ (not data/private/), except the one that is wrong on purpose
const problems = readdirSync(data).filter((name) => name.endsWith('.json') && name !== 'bad_example.json')

describe('checkProblem', () => {
  it('there are problems to check', () => {
    expect(problems.length).toBeGreaterThan(2)
  })

  it.each(problems)('accepts data/%s', (name) => {
    expect(checkProblem(read(name))).toMatchObject({ ok: true })
  })

  it('bad_example.json: says where, with a path for each place', () => {
    const check = checkProblem(read('bad_example.json'))
    expect(check.ok).toBe(false)
    if (check.ok) return
    expect(check.errors).toContainEqual({ path: '/employees/2', message: "must have required property 'id'" })
  })

  it('something that is not a problem at all', () => {
    expect(checkProblem([1, 2, 3])).toMatchObject({ ok: false, errors: [{ path: '/' }] })
  })
})

describe('checkScheduleFile', () => {
  it('a schedule by ids and names', () => {
    expect(checkScheduleFile({ assignments: { 'SUN-M': [104, 'Dana Levi'], 'SUN-E': [] } })).toMatchObject({ ok: true })
  })

  it('the same person twice in a shift, or something that is not an assignment', () => {
    expect(checkScheduleFile({ assignments: { 'SUN-M': [104, 104] } })).toMatchObject({
      ok: false,
      errors: [{ path: '/assignments/SUN-M' }],
    })
    expect(checkScheduleFile({ assignments: { 'SUN-M': [1.5] } }).ok).toBe(false)
    expect(checkScheduleFile({ shifts: {} }).ok).toBe(false)
  })
})
