// Starts the server (A13). Only on this computer (127.0.0.1): nothing outside
// it can reach the server until users and permissions exist (stage 6).
import { buildApp } from './app.ts'
import { findEngine } from './engine/findEngine.ts'
import { repoRoot } from './paths.ts'

const port = Number(process.env.PORT ?? 3000)
const engine = findEngine({ repoRoot })
const app = buildApp({ logger: true, engine })

// Without an engine the server still starts: opening a saved result works
// without one. Searching will not, and the log says why.
if (engine.found) {
  app.log.info(`engine: ${engine.command.file} (from ${engine.source})`)
} else {
  app.log.warn(
    `engine not found. Build it (Release is faster), or set ENGINE_PATH. Looked in:\n  ${engine.tried.join('\n  ')}`,
  )
}

try {
  await app.listen({ host: '127.0.0.1', port })
} catch (error) {
  app.log.error(error)
  process.exit(1)
}
