// The real engine for the tests that use it, when one is built (findEngine).
// Without one those tests are skipped, so "npm test" works on any computer.
// The CI builds the engine first and sets REQUIRE_ENGINE=1: there a missing
// engine fails the tests instead of skipping them unnoticed.
import { findEngine, type EngineLookup } from '../findEngine.ts'
import { repoRoot } from '../../paths.ts'

export function realEngine(): EngineLookup {
  const lookup = findEngine({ repoRoot })
  if (!lookup.found && process.env.REQUIRE_ENGINE === '1') {
    throw new Error(`REQUIRE_ENGINE=1, but no engine was found. Looked in:\n  ${lookup.tried.join('\n  ')}`)
  }
  return lookup
}
