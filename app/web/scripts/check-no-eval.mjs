// After the build: the site must not run text as code (A23, A24). Its
// Content Security Policy forbids it, so such code would break the site in a
// browser, which the tests (jsdom) do not show. The minifier writes
// "new Function(" as "Function(", so both are looked for, and eval(.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const assets = join(import.meta.dirname, '..', 'dist', 'assets')
const found = readdirSync(assets)
  .filter((file) => file.endsWith('.js'))
  .flatMap((file) => {
    const code = readFileSync(join(assets, file), 'utf8')
    return [...code.matchAll(/\b(?:Function|eval)\(/g)].map(
      (m) => `${file}: ${code.slice(Math.max(0, m.index - 40), m.index + 30)}`,
    )
  })

if (found.length > 0) {
  console.error(`The site runs text as code, which its CSP forbids (A24):\n  ${found.join('\n  ')}`)
  process.exit(1)
}
console.log('no code from text in the site (CSP, A24)')
