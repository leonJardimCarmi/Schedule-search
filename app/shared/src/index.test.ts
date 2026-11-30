// The app can read every example the engine writes: if the engine raises
// formatVersion (CONTRACT.md, "Versions and changes"), this test fails
// until the app is updated to the new version.
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SUPPORTED_FORMAT_VERSION } from './index.ts'

const examples = new URL('../../../contract/examples/', import.meta.url)
const files = readdirSync(examples).filter((name) => name.endsWith('.result.json'))

describe('contract examples', () => {
  it('there are examples to check', () => {
    expect(files.length).toBeGreaterThan(0)
  })

  it.each(files)('%s has the format version the app supports', (name) => {
    const result = JSON.parse(readFileSync(new URL(name, examples), 'utf8'))
    expect(result.formatVersion).toBe(SUPPORTED_FORMAT_VERSION)
  })
})
