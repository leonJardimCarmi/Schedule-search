// The checks written ahead of time (A24) answer exactly as Ajv does while
// running, which the server uses: the same files are good, and a bad file
// gets the same places that do not match.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { validateProblem, validateSchedule } from '../shared/src/compiledProblem.ts'
import { validateResult } from '../shared/src/compiled.ts'
import { standaloneModule } from './ajvStandalone.ts'

type Validate = ((data: unknown) => boolean) & { errors?: { instancePath: string; keyword: string }[] | null }

const read = (path: string): unknown => JSON.parse(readFileSync(join(import.meta.dirname, path), 'utf8'))
const cafe = read('../../contract/examples/cafe_december.result.json') as { schedules: unknown[]; run: object }
const week = read('../../data/example_week.json')

// The written modules are imported from files next to this one, so their
// imports of Ajv's helpers find node_modules as in the site
let folder: string
const written: Record<string, Record<string, Validate>> = {}
beforeAll(async () => {
  folder = mkdtempSync(join(import.meta.dirname, '.standalone-'))
  for (const name of ['./compiled.ts', './compiledProblem.ts'] as const) {
    const file = join(folder, name.replace('./', '').replace('.ts', '.mjs'))
    writeFileSync(file, standaloneModule(name))
    written[name] = await import(/* @vite-ignore */ pathToFileURL(file).href)
  }
})
afterAll(() => rmSync(folder, { recursive: true, force: true }))

const errorsOf = (validate: Validate, data: unknown) => {
  validate(data)
  return (validate.errors ?? []).map((e) => `${e.instancePath} ${e.keyword}`).sort()
}

describe('the checks written ahead of time', () => {
  it('have no code made from text, and no require()', () => {
    for (const name of ['./compiled.ts', './compiledProblem.ts'] as const) {
      const code = standaloneModule(name)
      expect(code).not.toMatch(/new Function|\beval\(|require\(/)
    }
  })

  it('a result: the same answers as Ajv while running', () => {
    const ahead = written['./compiled.ts'].validateResult
    const broken = { ...cafe, schedules: [{ rank: 'first' }], run: { ...cafe.run, status: 'maybe' } }
    expect(ahead(cafe)).toBe(true)
    expect(validateResult(cafe)).toBe(true)
    expect(errorsOf(ahead, broken)).toEqual(errorsOf(validateResult as Validate, broken))
    expect(errorsOf(ahead, broken).length).toBeGreaterThan(0)
  })

  it('a problem and a schedule: the same answers as Ajv while running', () => {
    const { validateProblem: problemAhead, validateSchedule: scheduleAhead } = written['./compiledProblem.ts']
    expect(problemAhead(week)).toBe(true)
    const brokenProblem = { ...(week as object), employees: 'nobody' }
    expect(errorsOf(problemAhead, brokenProblem)).toEqual(errorsOf(validateProblem as Validate, brokenProblem))
    const brokenSchedule = { assignments: { 'SUN-M': [{}] } }
    expect(errorsOf(scheduleAhead, brokenSchedule)).toEqual(errorsOf(validateSchedule as Validate, brokenSchedule))
    expect(scheduleAhead({ assignments: { 'SUN-M': [101, 'Dana'] } })).toBe(true)
  })
})
