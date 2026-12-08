// The searches the server runs (A13, A15): one at a time, and the last one
// stays in memory with all its progress events and its result, until the
// next one starts. Each search belongs to the business that started it
// (A22): only that business sees it. Knows nothing about HTTP (routes.ts does), so it is
// tested on its own.
import { randomUUID } from 'node:crypto'
import {
  checkResult,
  type ProgressEvent,
  type RunFailure,
  type RunOptions,
  type RunOutcomeKind,
  type RunStatus,
  type ScheduleSearchResult,
} from '@schedule-search/shared'
import { startEngine, type EngineCommand, type EngineOutcome, type EngineRun } from '../engine/runEngine.ts'

export type RunOutcome = { kind: 'result'; result: ScheduleSearchResult } | { kind: 'failed'; failure: RunFailure }

/** What a listener hears: each progress event with its number, then the end */
export type RunMessage = { type: 'progress'; id: number; event: ProgressEvent } | { type: 'end'; outcome: RunOutcomeKind }

export class Run {
  readonly id = randomUUID()
  readonly events: ProgressEvent[] = []
  stopRequested = false
  outcome: RunOutcome | null = null
  /** Settles when the search has ended and its outcome is known */
  readonly finished: Promise<RunOutcome>

  #engine: EngineRun | null = null
  #listeners = new Set<(message: RunMessage) => void>()
  #resolveFinished!: (outcome: RunOutcome) => void
  /** The business that started it (A22) */
  readonly businessId: number

  constructor(businessId: number) {
    this.businessId = businessId
    this.finished = new Promise((resolve) => (this.#resolveFinished = resolve))
  }

  /** A progress event from the engine: kept, and told to the listeners */
  progress(event: ProgressEvent): void {
    this.events.push(event)
    this.#tell({ type: 'progress', id: this.events.length - 1, event })
  }

  /** The engine that runs this search, once it has started */
  attach(engine: EngineRun): void {
    this.#engine = engine
    void engine.finished.then((engineOutcome) => {
      const outcome = toRunOutcome(engineOutcome)
      this.outcome = outcome
      this.#tell({ type: 'end', outcome: outcome.kind })
      this.#listeners.clear()
      this.#resolveFinished(outcome)
    })
  }

  get state(): RunStatus['state'] {
    return this.outcome ? 'finished' : 'running'
  }

  status(): RunStatus {
    return {
      id: this.id,
      state: this.state,
      stopRequested: this.stopRequested,
      latest: this.events.at(-1) ?? null,
      ...(this.outcome && { outcome: this.outcome.kind }),
    }
  }

  /** Asks the engine to stop. False if the search has already ended. */
  stop(): boolean {
    if (this.outcome) return false
    this.stopRequested = true
    this.#engine?.stop()
    return true
  }

  kill(): void {
    this.#engine?.kill()
  }

  /**
   * Tells the listener every event from number `from` on (those that already
   * happened at once), then each new one, then the end. Returns a function
   * that stops listening.
   */
  listen(listener: (message: RunMessage) => void, from = 0): () => void {
    this.events.slice(Math.max(0, from)).forEach((event, i) => {
      listener({ type: 'progress', id: Math.max(0, from) + i, event })
    })
    if (this.outcome) {
      listener({ type: 'end', outcome: this.outcome.kind })
      return () => {}
    }
    this.#listeners.add(listener)
    return () => this.#listeners.delete(listener)
  }

  #tell(message: RunMessage) {
    for (const listener of this.#listeners) listener(message)
  }
}

export class RunInProgressError extends Error {}

export interface Runner {
  /** Starts a search for a business. Throws RunInProgressError if one is running, or if the engine does not start. */
  start(businessId: number, problem: unknown, options?: RunOptions): Promise<Run>
  /** The search that runs now, or the last one */
  current(): Run | null
  /** Ends a search that runs, at once (when the server shuts down) */
  close(): Promise<void>
}

export function createRunner(engine: EngineCommand): Runner {
  let current: Run | null = null
  let busy = false // set before anything is awaited, so two requests at once cannot both start

  return {
    async start(businessId, problem, options = {}) {
      if (busy) throw new RunInProgressError('another search is running')
      busy = true
      const run = new Run(businessId)
      try {
        run.attach(
          await startEngine({ engine, problem, options: engineOptions(options), onProgress: (e) => run.progress(e) }),
        )
      } catch (error) {
        busy = false
        throw error
      }
      current = run
      void run.finished.then(() => (busy = false))
      return run
    },
    current: () => current,
    async close() {
      if (current && current.state === 'running') {
        current.kill()
        await current.finished
      }
    },
  }
}

/** The options the server allows, as the engine's arguments. Nothing else reaches the command line. */
function engineOptions({ timeLimit }: RunOptions): string[] {
  return timeLimit === undefined ? [] : ['--time-limit', String(timeLimit)]
}

export function toRunOutcome(outcome: EngineOutcome): RunOutcome {
  if (outcome.kind === 'noResult') {
    const { reason, exitCode, messages } = outcome
    return { kind: 'failed', failure: { reason, exitCode, messages } }
  }
  // What the engine writes is checked too (A8): the site gets only results of the contract.
  const check = checkResult(outcome.result)
  if (check.ok) return { kind: 'result', result: check.result }
  return {
    kind: 'failed',
    failure: { reason: 'invalidResult', exitCode: outcome.exitCode, messages: outcome.messages, problem: check.problem },
  }
}
