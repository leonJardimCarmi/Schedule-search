import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BUILD_DIRS, findEngine, isDebugBuild } from './findEngine.ts'

const repoRoot = resolve('/repo')
const at = (...parts: string[]) => join(repoRoot, ...parts)
const only = (...files: string[]) => (path: string) => files.includes(path)

describe('finding the engine', () => {
  it('the Release build first, because Debug is much slower', () => {
    const release = at('out', 'build', 'x64-Release', 'schedule_search.exe')
    const debug = at('out', 'build', 'x64-Debug', 'schedule_search.exe')
    expect(findEngine({ repoRoot, env: {}, platform: 'win32', isFile: only(debug, release) })).toEqual({
      found: true,
      command: { file: release, args: [] },
      source: 'build',
    })
  })

  it('the Debug build when it is the only one', () => {
    const debug = at('out', 'build', 'x64-Debug', 'schedule_search.exe')
    expect(findEngine({ repoRoot, env: {}, platform: 'win32', isFile: only(debug) })).toMatchObject({
      found: true,
      command: { file: debug },
    })
  })

  it('on Linux and macOS the program has no .exe', () => {
    const linux = at('build', 'schedule_search')
    expect(findEngine({ repoRoot, env: {}, platform: 'linux', isFile: only(linux) })).toMatchObject({
      found: true,
      command: { file: linux },
    })
  })

  it('ENGINE_PATH wins, relative to the repository', () => {
    const mine = at('engines', 'my_engine')
    const release = at('out', 'build', 'x64-Release', 'schedule_search')
    expect(
      findEngine({ repoRoot, env: { ENGINE_PATH: 'engines/my_engine' }, platform: 'linux', isFile: only(mine, release) }),
    ).toEqual({ found: true, command: { file: mine, args: [] }, source: 'ENGINE_PATH' })
  })

  it('a wrong ENGINE_PATH is reported, not replaced by the build', () => {
    const release = at('out', 'build', 'x64-Release', 'schedule_search')
    expect(
      findEngine({ repoRoot, env: { ENGINE_PATH: 'nothing/here' }, platform: 'linux', isFile: only(release) }),
    ).toEqual({ found: false, tried: [at('nothing', 'here')] })
  })

  it('no engine anywhere: says every place it looked', () => {
    const lookup = findEngine({ repoRoot, env: {}, platform: 'linux', isFile: only() })
    expect(lookup).toEqual({ found: false, tried: BUILD_DIRS.map((dir) => at(...dir, 'schedule_search')) })
  })
})

describe('a Debug build', () => {
  it('is told apart by its folder, on Windows and on Linux', () => {
    expect(isDebugBuild('C:\\repo\\out\\build\\x64-Debug\\schedule_search.exe')).toBe(true)
    expect(isDebugBuild('/repo/build/Debug/schedule_search')).toBe(true)
    expect(isDebugBuild('C:\\repo\\out\\build\\x64-Release\\schedule_search.exe')).toBe(false)
    expect(isDebugBuild('/repo/build/schedule_search')).toBe(false)
  })
})
