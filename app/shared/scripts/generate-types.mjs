// Generates TypeScript types from the contract's JSON Schema (D55, A3).
//   npm run generate          writes src/generated/result.ts, problem.ts and schedule.ts
//   npm run generate:check    fails if that file is not what the schema gives (CI)
// The schema in contract/ is the engine's (A2): never edit it from here.
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { compileFromFile } from 'json-schema-to-typescript'

const contract = new URL('../../../contract/', import.meta.url)
const generated = new URL('../src/generated/', import.meta.url)

const files = [
  { schema: 'result.schema.json', output: 'result.ts' },
  { schema: 'problem.schema.json', output: 'problem.ts' },
  { schema: 'schedule.schema.json', output: 'schedule.ts' },
]

// $defs whose name would clash with something built into JavaScript
const renames = { date: 'IsoDate' }

const banner = `// GENERATED FILE, do not edit.
// Made from contract/{schema} by app/shared/scripts/generate-types.mjs.
// To update it after the contract changes: npm run generate (in app/).
`

const check = process.argv.includes('--check')
let stale = false

for (const { schema, output } of files) {
  const source = fileURLToPath(new URL(schema, contract))
  const target = new URL(output, generated)
  const ts = await compileFromFile(source, {
    bannerComment: banner.replace('{schema}', schema),
    customName: (_schema, defName) => renames[defName],
    style: { singleQuote: true, semi: false },
  })
  if (check) {
    const current = await readFile(target, 'utf8').catch(() => '')
    if (current.replace(/\r\n/g, '\n') !== ts) {
      console.error(`${output} is out of date: run "npm run generate" in app/`)
      stale = true
    }
  } else {
    await writeFile(target, ts)
    console.log(`wrote src/generated/${output}`)
  }
}

if (stale) process.exit(1)
