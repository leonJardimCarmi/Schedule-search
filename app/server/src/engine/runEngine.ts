// Runs the engine on one problem (A13; contract/CONTRACT.md, "Getting a
// result" and "Progress and stopping"):
//
//   schedule_search problem.json --json - --progress --stop-on-stdin
//
// stdout: the result, one JSON document at the end.
// stderr: one progress event per line (those that start with "{"), and
//         plain-text warnings.
// stdin:  stays open; the line "stop" asks the engine to stop. This is the
//         way that works on Windows too, where kill() ends the engine at
//         once, without a result. stdin must never be empty or closed while
//         the search should go on: the engine would take that as "stop".
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import type { ProgressEvent } from '@schedule-search/shared'
import { parseProgressLine } from './progress.ts'

/** The program to run, and anything that comes before the engine's own arguments. */
export interface EngineCommand {
  file: string
  args: string[]
}

export interface EngineRunOptions {
  engine: EngineCommand
  /** The problem, as an object. It is written to a file for the engine. */
  problem: unknown
  /** More options for the engine, such as ['--time-limit', '30'] */
  options?: string[]
  onProgress?: (event: ProgressEvent) => void
  /**
   * search (the default): a search that reports its progress and can be
   * stopped (--progress --stop-on-stdin). once: no search, such as --check
   * (A21): it ends by itself in a moment, so its stdin is closed at once.
   */
  mode?: 'search' | 'once'
  /** More files for the engine, by name, written next to problem.json: { "schedule.json": {...} } */
  files?: Record<string, unknown>
}

export type EngineOutcome =
  /** The engine wrote a JSON document. Not checked against the schema here. */
  | { kind: 'result'; exitCode: number | null; result: unknown; messages: string[] }
  /** It ended without one: it crashed, was killed, or wrote something else. */
  | {
      kind: 'noResult'
      reason: 'noOutput' | 'notJson'
      exitCode: number | null
      signal: NodeJS.Signals | null
      messages: string[]
    }

export interface EngineRun {
  /** Settles when the engine has ended. Never rejects. */
  readonly finished: Promise<EngineOutcome>
  /** Asks the engine to stop: it ends with the best schedule found so far. */
  stop(): void
  /** Ends the engine at once, without a result (for when the server shuts down). */
  kill(): void
}

/** The file name the engine sees, in its own folder, so its messages say "problem.json: ..." */
const PROBLEM_FILE = 'problem.json'

/**
 * Starts the engine. Resolves once it is running; rejects if it could not be
 * started (no such file, not a program).
 */
export async function startEngine({
  engine,
  problem,
  options = [],
  onProgress,
  mode = 'search',
  files = {},
}: EngineRunOptions): Promise<EngineRun> {
  // Each run gets its own folder, removed when the engine ends.
  const dir = await mkdtemp(join(tmpdir(), 'schedule-search-'))
  const removeDir = () => rm(dir, { recursive: true, force: true })

  let child: ChildProcessWithoutNullStreams
  try {
    await writeFile(join(dir, PROBLEM_FILE), JSON.stringify(problem))
    for (const [name, content] of Object.entries(files)) {
      // Only a plain file name: nothing is written outside the run's own folder
      if (!/^[\w.-]+$/.test(name) || name === PROBLEM_FILE) throw new Error(`not a file name for the engine: ${name}`)
      await writeFile(join(dir, name), JSON.stringify(content))
    }
    const talk = mode === 'search' ? ['--progress', '--stop-on-stdin'] : []
    // An array of arguments and no shell: nothing in them is ever read as a command.
    child = spawn(
      engine.file,
      [...engine.args, PROBLEM_FILE, '--json', '-', ...talk, ...options],
      { cwd: dir, stdio: 'pipe', windowsHide: true },
    )
    // Writing "stop" after the engine has already ended fails with EPIPE.
    // That is not a problem: the engine was ending anyway.
    child.stdin.on('error', () => {})
    await started(child)
    // Without --stop-on-stdin the engine never reads stdin; closed at once,
    // it cannot hold the engine open at its end (as on Windows, A14)
    if (mode === 'once') child.stdin.end()
  } catch (error) {
    await removeDir()
    throw new Error(`could not start the engine: ${engine.file}`, { cause: error })
  }

  child.on('error', () => {}) // reported through 'close' below

  const stdout: Buffer[] = []
  child.stdout.on('data', (chunk: Buffer) => stdout.push(chunk))

  const messages: string[] = []
  createInterface({ input: child.stderr, crlfDelay: Infinity }).on('line', (line) => {
    const event = parseProgressLine(line)
    if (event?.event === 'done') releaseStdin()
    if (event) onProgress?.(event)
    else if (line.trim() !== '') messages.push(line.trimEnd())
  })

  // After "done" the search is over, so stdin has nothing left to do, and it
  // is closed. On Windows the engine does not end while its stdin is open:
  // the thread that waits on it holds stdin, and the program's exit waits
  // for that thread. The result is written, and then the engine hangs.
  function releaseStdin() {
    if (!child.stdin.writableEnded) child.stdin.end()
  }

  const finished = new Promise<EngineOutcome>((resolve) => {
    // 'close' comes after stdout and stderr have both ended, so every line
    // and every byte has been read by then.
    child.on('close', (exitCode, signal) => {
      void removeDir().finally(() => resolve(outcome(stdout, exitCode, signal, messages)))
    })
  })

  return {
    finished,
    stop() {
      if (!child.stdin.writableEnded) child.stdin.end('stop\n')
    },
    kill() {
      child.kill()
    },
  }
}

/** Resolves when the program is running, rejects if it could not be started. */
function started(child: ChildProcessWithoutNullStreams): Promise<void> {
  return new Promise((resolve, reject) => {
    child.once('spawn', resolve)
    child.once('error', reject)
  })
}

function outcome(
  stdout: Buffer[],
  exitCode: number | null,
  signal: NodeJS.Signals | null,
  messages: string[],
): EngineOutcome {
  const text = Buffer.concat(stdout).toString('utf8').trim()
  if (text === '') return { kind: 'noResult', reason: 'noOutput', exitCode, signal, messages }
  try {
    return { kind: 'result', exitCode, result: JSON.parse(text), messages }
  } catch {
    return { kind: 'noResult', reason: 'notJson', exitCode, signal, messages }
  }
}
