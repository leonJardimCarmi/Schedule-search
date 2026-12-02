import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { ProgressEvent } from '@schedule-search/shared'
import { describe, expect, it } from 'vitest'
import { startEngine, type EngineCommand } from './runEngine.ts'

// The fake engine is a Node script, run by the same Node that runs the tests.
const fake: EngineCommand = {
  file: process.execPath,
  args: [fileURLToPath(new URL('test/fake-engine.mjs', import.meta.url))],
}

async function run(problem: object, options?: string[]) {
  const events: ProgressEvent[] = []
  const engine = await startEngine({ engine: fake, problem, options, onProgress: (e) => events.push(e) })
  return { engine, events }
}

describe('running the engine', () => {
  it('gives it the problem as a file, and the options that make it talk to a server', async () => {
    const problem = { fake: 'echo', period: { start: '2026-11-08', end: '2026-11-14' } }
    const { engine } = await run(problem, ['--time-limit', '7'])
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

  it('reads the progress events in order, and keeps the plain-text lines apart', async () => {
    const { engine, events } = await run({ fake: 'quick' })
    const outcome = await engine.finished

    expect(events.map((e) => e.event)).toEqual(['start', 'improved', 'done'])
    expect(events[1]).toEqual({ event: 'improved', nodes: 5, ms: 0.1, score: { medium: 0, soft: 4 }, place: 0 })
    expect(outcome).toEqual({
      kind: 'result',
      exitCode: 0,
      result: { formatVersion: 1, run: { status: 'found', exitCode: 0 }, schedules: [] },
      messages: ['warning: problem.json: shifts[S2]: no one can work it'],
    })
  })

  it('stop: writes the line stop, and the engine ends with a result', async () => {
    const events: ProgressEvent[] = []
    const engine = await startEngine({
      engine: fake,
      problem: { fake: 'untilStop' },
      onProgress: (event) => {
        events.push(event)
        if (event.event === 'tick' && event.nodes >= 3 * 1024) engine.stop()
      },
    })
    const outcome = await engine.finished

    expect(outcome.kind).toBe('result')
    if (outcome.kind !== 'result') return
    expect(outcome.result).toMatchObject({ run: { stopped: 'request', heard: 'stop\n' } })
    expect(events.at(-1)).toMatchObject({ event: 'done', stopped: 'request' })
  })

  it('stop after the engine has ended does nothing', async () => {
    const { engine } = await run({ fake: 'quick' })
    await engine.finished
    expect(() => engine.stop()).not.toThrow()
  })

  it('an engine that writes something that is not JSON: no result, with its exit code and its messages', async () => {
    const { engine } = await run({ fake: 'crash' })
    expect(await engine.finished).toEqual({
      kind: 'noResult',
      reason: 'notJson',
      exitCode: 5,
      signal: null,
      messages: ['fatal: something went wrong'],
    })
  })

  it('an engine that writes nothing: no result', async () => {
    const { engine } = await run({ fake: 'silent' })
    expect(await engine.finished).toMatchObject({ kind: 'noResult', reason: 'noOutput', exitCode: 3 })
  })

  it('kill ends the engine at once, without a result', async () => {
    const { engine, events } = await run({ fake: 'untilStop' })
    await expect.poll(() => events.length).toBeGreaterThan(1)
    engine.kill()
    expect(await engine.finished).toMatchObject({ kind: 'noResult', reason: 'noOutput' })
  })

  it('runs in a folder of its own, which is removed when the engine ends', async () => {
    const { engine } = await run({ fake: 'echo' })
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
