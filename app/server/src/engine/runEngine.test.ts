import { existsSync, readFileSync } from 'node:fs'
import type { ProgressEvent } from '@schedule-search/shared'
import { describe, expect, it } from 'vitest'
import { startEngine, type EngineCommand } from './runEngine.ts'
import { fakeEngine, type FakeMode } from './test/fakeEngine.ts'

const weekExample: unknown = JSON.parse(
  readFileSync(new URL('../../../../contract/examples/example_week.result.json', import.meta.url), 'utf8'),
)

async function run(mode: FakeMode, problem: object = {}, options?: string[]) {
  const events: ProgressEvent[] = []
  const engine = await startEngine({ engine: fakeEngine(mode), problem, options, onProgress: (e) => events.push(e) })
  return { engine, events }
}

describe('running the engine', () => {
  it('gives it the problem as a file, and the options that make it talk to a server', async () => {
    const problem = { period: { start: '2026-11-08', end: '2026-11-14' } }
    const { engine } = await run('echo', problem, ['--time-limit', '7'])
    const outcome = await engine.finished

    expect(outcome.kind).toBe('result')
    if (outcome.kind !== 'result') return
    const echoed = outcome.result as { args: string[]; problem: object }
    expect(echoed.args).toEqual([
      'problem.json',
      '--json',
      '-',
      '--progress',
      '--stop-on-stdin',
      '--time-limit',
      '7',
    ])
    expect(echoed.problem).toEqual(problem)
  })

  it('once (a check, A21): no progress and no stop on stdin, and more files next to the problem', async () => {
    const schedule = { assignments: { 'SUN-M': [104] } }
    const engine = await startEngine({
      engine: fakeEngine('echo'),
      problem: {},
      options: ['--check', 'schedule.json'],
      mode: 'once',
      files: { 'schedule.json': schedule },
    })
    const outcome = await engine.finished
    if (outcome.kind !== 'result') throw new Error('expected a result')
    expect(outcome.result).toMatchObject({ args: ['problem.json', '--json', '-', '--check', 'schedule.json'], schedule })
  })

  it('a file name that could leave the run own folder is refused', async () => {
    await expect(
      startEngine({ engine: fakeEngine('echo'), problem: {}, files: { '../outside.json': {} } }),
    ).rejects.toThrow('could not start the engine')
  })

  it('reads the progress events in order, and keeps the plain-text lines apart', async () => {
    const { engine, events } = await run('quick')
    const outcome = await engine.finished

    expect(events.map((e) => e.event)).toEqual(['start', 'improved', 'done'])
    expect(events[1]).toEqual({ event: 'improved', nodes: 5, ms: 0.1, score: { medium: 0, soft: 4 }, place: 0 })
    expect(outcome).toEqual({
      kind: 'result',
      exitCode: 0,
      result: weekExample,
      messages: ['warning: problem.json: shifts[S2]: no one can work it'],
    })
  })

  it('stop: writes the line stop, and the engine ends with a result', async () => {
    const events: ProgressEvent[] = []
    const engine = await startEngine({
      engine: fakeEngine('untilStop'),
      problem: {},
      onProgress: (event) => {
        events.push(event)
        if (event.event === 'tick' && event.nodes >= 3 * 1024) engine.stop()
      },
    })
    const outcome = await engine.finished

    expect(outcome.kind).toBe('result')
    if (outcome.kind !== 'result') return
    expect(outcome.result).toMatchObject({ run: { stopped: 'request' } })
    expect(outcome.messages).toEqual(['heard "stop\\n"'])
    expect(events.at(-1)).toMatchObject({ event: 'done', stopped: 'request' })
  })

  it('closes stdin after done, because on Windows the engine does not end while it is open', async () => {
    const { engine } = await run('holdsStdin')
    expect(await engine.finished).toMatchObject({ kind: 'result', exitCode: 0 })
  })

  it('stop after the engine has ended does nothing', async () => {
    const { engine } = await run('quick')
    await engine.finished
    expect(() => engine.stop()).not.toThrow()
  })

  it('an engine that writes something that is not JSON: no result, with its exit code and its messages', async () => {
    const { engine } = await run('crash')
    expect(await engine.finished).toEqual({
      kind: 'noResult',
      reason: 'notJson',
      exitCode: 5,
      signal: null,
      messages: ['fatal: something went wrong'],
    })
  })

  it('an engine that writes nothing: no result', async () => {
    const { engine } = await run('silent')
    expect(await engine.finished).toMatchObject({ kind: 'noResult', reason: 'noOutput', exitCode: 3 })
  })

  it('kill ends the engine at once, without a result', async () => {
    const { engine, events } = await run('untilStop')
    await expect.poll(() => events.length).toBeGreaterThan(1)
    engine.kill()
    expect(await engine.finished).toMatchObject({ kind: 'noResult', reason: 'noOutput' })
  })

  it('runs in a folder of its own, which is removed when the engine ends', async () => {
    const { engine } = await run('echo')
    const outcome = await engine.finished
    if (outcome.kind !== 'result') throw new Error('expected a result')
    const { cwd } = outcome.result as { cwd: string }
    expect(cwd).toMatch(/schedule-search-/)
    expect(existsSync(cwd)).toBe(false)
  })

  it('an engine that does not exist: the start fails, with the path in the message', async () => {
    const missing: EngineCommand = { file: '/no/such/schedule_search', args: [] }
    await expect(startEngine({ engine: missing, problem: {} })).rejects.toThrow(
      'could not start the engine: /no/such/schedule_search',
    )
  })
})
