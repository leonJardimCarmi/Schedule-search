// The runner against the real engine, when one is built (findEngine). The
// CI does not build the engine for the app's checks, so there these tests
// are skipped; on a computer with a build they run.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkResult, type ProgressEvent } from '@schedule-search/shared'
import { describe, expect, it } from 'vitest'
import { repoRoot } from '../paths.ts'
import { findEngine } from './findEngine.ts'
import { startEngine } from './runEngine.ts'

const lookup = findEngine({ repoRoot })
const readJson = (...path: string[]): unknown => JSON.parse(readFileSync(join(repoRoot, ...path), 'utf8'))

describe.skipIf(!lookup.found)('the real engine', () => {
  const engine = lookup.found ? lookup.command : { file: '', args: [] }

  it('the week example: the same schedules as the contract example, and a valid result', async () => {
    const events: ProgressEvent[] = []
    const run = await startEngine({
      engine,
      problem: readJson('data', 'example_week.json'),
      // The contract example was made with --min-diff 1 (contract/examples/README.md)
      options: ['--min-diff', '1'],
      onProgress: (e) => events.push(e),
    })
    const outcome = await run.finished

    expect(outcome.kind).toBe('result')
    if (outcome.kind !== 'result') return
    const check = checkResult(outcome.result)
    expect(check.ok).toBe(true)
    if (!check.ok) return
    const expected = readJson('contract', 'examples', 'example_week.result.json') as typeof check.result
    expect(check.result.schedules).toEqual(expected.schedules)
    expect(check.result.run).toMatchObject({ status: 'found', complete: true })
    expect(events[0]).toMatchObject({ event: 'start', mode: 'best' })
    expect(events.at(-1)).toMatchObject({ event: 'done', status: 'found', complete: true })
  })

  it('stopping a long search: the best schedule so far, marked as stopped', async () => {
    const started = Date.now()
    const run = await startEngine({
      engine,
      problem: readJson('data', 'cafe_december.json'),
      options: ['--time-limit', '60'],
      onProgress: (event) => {
        if (event.event === 'tick') run.stop() // after about one second
      },
    })
    const outcome = await run.finished

    expect(Date.now() - started).toBeLessThan(15_000)
    expect(outcome.kind).toBe('result')
    if (outcome.kind !== 'result') return
    expect(outcome.exitCode).toBe(0)
    expect(outcome.result).toMatchObject({ run: { status: 'found', complete: false, stopped: 'request' } })
    expect(checkResult(outcome.result).ok).toBe(true)
  }, 20_000)

  it('a problem with errors: a result with inputError and the errors, which name problem.json', async () => {
    const run = await startEngine({ engine, problem: readJson('data', 'bad_example.json') })
    const outcome = await run.finished

    expect(outcome.kind).toBe('result')
    if (outcome.kind !== 'result') return
    expect(outcome.exitCode).toBe(1)
    const result = outcome.result as { run: unknown; diagnostics: { where: string }[] }
    expect(result.run).toEqual({ status: 'inputError', exitCode: 1 })
    expect(result.diagnostics[0].where).toBe('problem.json: employees[0].availability[0].date')
  })
})
