// The checks of the contract's files, written by Ajv ahead of time (A24).
// shared/src/compiled.ts and compiledProblem.ts make the checks while the
// program runs, with new Function, as Ajv does; the site's Content Security
// Policy (A23) does not let text run as code, so in the site, and only there,
// they are replaced by the same checks as code. Made on every build, every
// start of the dev server and every test run, from the schemas themselves:
// nothing generated is kept in Git (unlike the rejected way of A12).
import { Ajv2020 } from 'ajv/dist/2020.js'
import * as standalone from 'ajv/dist/standalone/index.js'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import { AJV_OPTIONS } from '../shared/src/ajv.ts'

// A CommonJS module: its function is .default, under one more .default
// depending on who loads it (Node, or the bundler of vite.config)
type StandaloneCode = (ajv: Ajv2020, refs: Record<string, string>) => string
const loaded = standalone as unknown as { default: StandaloneCode | { default: StandaloneCode } }
const standaloneCode: StandaloneCode = typeof loaded.default === 'function' ? loaded.default : loaded.default.default

const schema = (name: string): object =>
  JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', 'contract', `${name}.schema.json`), 'utf8'))

/** The modules this replaces, by their name in shared/src, and what each exports */
const MODULES: Record<string, Record<string, string>> = {
  './compiled.ts': { validateResult: 'result' },
  './compiledProblem.ts': { validateProblem: 'problem', validateSchedule: 'schedule' },
}

/** The module that stands for one of shared/src's (exported for its test) */
export function standaloneModule(name: keyof typeof MODULES): string {
  return write(MODULES[name])
}

function write(exports: Record<string, string>): string {
  const ajv = new Ajv2020({ ...AJV_OPTIONS, code: { source: true, esm: true } })
  for (const name of new Set(Object.values(exports))) ajv.addSchema(schema(name), name)
  const code = standaloneCode(ajv, exports)
  // Ajv writes its few helpers as CommonJS require(), which a browser has not:
  // each becomes an import
  const helpers: string[] = []
  const body = code.replace(/require\("([^"]+)"\)\.default/g, (_: string, path: string) => {
    const name = `ajvHelper${helpers.length}`
    helpers.push(
      `import * as ${name}Module from "${path}.js";\nconst ${name} = ${name}Module.default?.default ?? ${name}Module.default;`,
    )
    return name
  })
  if (/require\(/.test(body)) throw new Error('Ajv wrote a require() that is not a helper: see web/ajvStandalone.ts')
  return `${helpers.join('\n')}\n${body.replace(/^"use strict";/, '')}`
}

export function ajvStandalone(): Plugin {
  const prefix = '\0ajv-standalone:'
  return {
    name: 'ajv-standalone',
    enforce: 'pre',
    resolveId(source, importer) {
      if (source in MODULES && importer && /[\\/]shared[\\/]src[\\/]/.test(importer)) return prefix + source
      return null
    },
    load(id) {
      return id.startsWith(prefix) ? write(MODULES[id.slice(prefix.length)]) : null
    },
  }
}
