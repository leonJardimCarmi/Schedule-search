// The command that runs the fake engine (fake-engine.mjs), for tests: the
// same Node that runs the tests, the script, and what the fake should do.
import { fileURLToPath } from 'node:url'
import type { EngineCommand } from '../runEngine.ts'

export type FakeMode = 'echo' | 'quick' | 'untilStop' | 'holdsStdin' | 'crash' | 'silent' | 'checked' | 'hang'

export function fakeEngine(mode: FakeMode): EngineCommand {
  return { file: process.execPath, args: [fileURLToPath(new URL('fake-engine.mjs', import.meta.url)), mode] }
}
