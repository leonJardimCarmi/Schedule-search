// Checks of a hand-made schedule (A21): the engine with --check, and no
// search. Each takes milliseconds, so they are not "the search" of the
// server (one at a time, A13): several may run at once, up to a limit, and
// each answers its own request. One that does not end in time is ended.
import { startEngine, type EngineCommand } from '../engine/runEngine.ts'
import { toRunOutcome, type RunOutcome } from './runner.ts'

export interface CheckRequestParts {
  problem: unknown
  schedule: { assignments: Record<string, (number | string)[]> }
  /** --explain: could this employee also work this shift, in the hand-made schedule */
  explain?: { employee: number | string; shift: string }
}

export type CheckOutcome = RunOutcome | { kind: 'busy' }

export interface Checker {
  check(request: CheckRequestParts): Promise<CheckOutcome>
}

export interface CheckerOptions {
  /** How many checks may run at once */
  maxAtOnce?: number
  /** After this, a check is ended, and fails with "timeout" */
  timeoutMs?: number
}

export function createChecker(engine: EngineCommand, { maxAtOnce = 4, timeoutMs = 10_000 }: CheckerOptions = {}): Checker {
  let running = 0
  return {
    async check({ problem, schedule, explain }) {
      if (running >= maxAtOnce) return { kind: 'busy' }
      running++
      try {
        const options = ['--check', 'schedule.json']
        // Arguments, not a shell: the employee and the shift cannot become a command
        if (explain) options.push('--explain', String(explain.employee), explain.shift)
        const run = await startEngine({ engine, problem, options, mode: 'once', files: { 'schedule.json': schedule } })
        let timedOut = false
        const timer = setTimeout(() => {
          timedOut = true
          run.kill()
        }, timeoutMs)
        const outcome = await run.finished
        clearTimeout(timer)
        if (timedOut) {
          return { kind: 'failed', failure: { reason: 'timeout', exitCode: null, messages: outcome.messages } }
        }
        return toRunOutcome(outcome)
      } finally {
        running--
      }
    },
  }
}
