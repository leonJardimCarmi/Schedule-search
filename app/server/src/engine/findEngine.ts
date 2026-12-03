// Finds the engine's program (A13). ENGINE_PATH wins when it is set; without
// it, the places where Visual Studio and CMake put the build, the faster
// Release build first.
import { statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { EngineCommand } from './runEngine.ts'

export type EngineLookup =
  | { found: true; command: EngineCommand; source: 'ENGINE_PATH' | 'build' }
  | { found: false; tried: string[] }

export interface FindEngineOptions {
  repoRoot: string
  env?: Record<string, string | undefined>
  platform?: NodeJS.Platform
  /** Whether a file is there. Tests pass their own. */
  isFile?: (path: string) => boolean
}

/** The build folders, in the order they are tried. */
export const BUILD_DIRS = [
  ['out', 'build', 'x64-Release'], // Visual Studio, Release
  ['out', 'build', 'x64-Debug'], // Visual Studio, Debug (about 13 times slower)
  ['build', 'Release'], // CMake with a multi-config generator
  ['build', 'Debug'],
  ['build'], // CMake on Linux or macOS
]

export function findEngine({
  repoRoot,
  env = process.env,
  platform = process.platform,
  isFile = fileExists,
}: FindEngineOptions): EngineLookup {
  // An ENGINE_PATH that is wrong is reported, not replaced by another
  // engine: the user asked for that one.
  const fromEnv = env.ENGINE_PATH?.trim()
  if (fromEnv) {
    const path = resolve(repoRoot, fromEnv) // relative to the repository
    return isFile(path)
      ? { found: true, command: { file: path, args: [] }, source: 'ENGINE_PATH' }
      : { found: false, tried: [path] }
  }

  const program = platform === 'win32' ? 'schedule_search.exe' : 'schedule_search'
  const tried = BUILD_DIRS.map((dir) => join(repoRoot, ...dir, program))
  const path = tried.find(isFile)
  return path ? { found: true, command: { file: path, args: [] }, source: 'build' } : { found: false, tried }
}

function fileExists(path: string): boolean {
  return statSync(path, { throwIfNoEntry: false })?.isFile() ?? false
}

/** Whether the program is in a Debug build folder (out/build/x64-Debug, build/Debug) */
export function isDebugBuild(path: string): boolean {
  return /[\\/](x64-)?Debug[\\/]/.test(path)
}
