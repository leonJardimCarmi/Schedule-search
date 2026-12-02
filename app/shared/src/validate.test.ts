import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { MAX_ERRORS } from './ajv.ts'
import { checkResult, readResult } from './validate.ts'

const examples = new URL('../../../contract/examples/', import.meta.url)
const files = readdirSync(examples).filter((name) => name.endsWith('.result.json'))
const text = (name: string) => readFileSync(new URL(name, examples), 'utf8')
const cafe = () => JSON.parse(text('cafe_december.result.json'))

describe('readResult', () => {
  it.each(files)('accepts %s', (name) => {
    const check = readResult(text(name))
    expect(check.ok).toBe(true)
  })

  it('says when the text is not JSON', () => {
    const check = readResult('{ "formatVersion": 1, ')
    expect(check).toMatchObject({ ok: false, problem: { kind: 'notJson' } })
  })

  it('says when the JSON is not a result at all', () => {
    expect(readResult('[1, 2, 3]')).toMatchObject({ ok: false, problem: { kind: 'notAResult' } })
    expect(readResult('{ "assignments": {} }')).toMatchObject({
      ok: false,
      problem: { kind: 'notAResult' },
    })
  })

  it('says when the file is from a newer contract, before checking the rest', () => {
    const data = { ...cafe(), formatVersion: 2, aFieldFromTheFuture: true }
    expect(checkResult(data)).toEqual({
      ok: false,
      problem: { kind: 'unsupportedVersion', version: 2 },
    })
  })
})

describe('checkResult: where the file breaks the contract', () => {
  it('a value the contract does not allow', () => {
    const data = cafe()
    data.schedules[0].shifts[3].status = 'half'
    const check = checkResult(data)
    expect(check.ok).toBe(false)
    if (check.ok || check.problem.kind !== 'invalid') throw new Error('expected invalid')
    expect(check.problem.errors.map((e) => e.path)).toContain('/schedules/0/shifts/3/status')
  })

  it('a missing field', () => {
    const data = cafe()
    delete data.problem.employees[0].name
    const check = checkResult(data)
    if (check.ok || check.problem.kind !== 'invalid') throw new Error('expected invalid')
    expect(check.problem.errors).toContainEqual(
      expect.objectContaining({ path: '/problem/employees/0' }),
    )
  })

  it('keeps at most MAX_ERRORS errors', () => {
    const data = cafe()
    for (const shift of data.schedules[0].shifts) shift.status = 'half'
    const check = checkResult(data)
    if (check.ok || check.problem.kind !== 'invalid') throw new Error('expected invalid')
    expect(check.problem.errors).toHaveLength(MAX_ERRORS)
  })
})
