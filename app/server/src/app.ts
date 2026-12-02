// The server's routes (A13). buildApp() makes the server without starting
// it, so the tests can send it requests with app.inject(), with no network.
import Fastify, { type FastifyInstance } from 'fastify'
import type { EngineLookup } from './engine/findEngine.ts'

export interface AppOptions {
  logger?: boolean
  /** Where the engine is (findEngine). Without one, the server says it is missing. */
  engine?: EngineLookup
}

export function buildApp({ logger = false, engine = { found: false, tried: [] } }: AppOptions = {}): FastifyInstance {
  // A problem for a month with its availability is well under 1 MB.
  const app = Fastify({ logger, bodyLimit: 5 * 1024 * 1024 })

  // Whether the server is up, and whether it can run searches. Where the
  // engine is stays in the server's log: a page has no need for the path.
  app.get('/api/health', async () => ({ status: 'ok', engine: engine.found ? 'found' : 'missing' }))

  return app
}
