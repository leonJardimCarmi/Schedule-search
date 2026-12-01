// The server's routes, built without starting to listen, so tests call them
// with app.inject() and no network (A13). main.ts starts it for real.
import Fastify, { type FastifyInstance } from 'fastify'

export interface AppOptions {
  /** Fastify's logger: on when running, off in tests */
  logger?: boolean
}

export function buildApp({ logger = false }: AppOptions = {}): FastifyInstance {
  const app = Fastify({
    logger,
    // A problem file is a few hundred KB at most; refuse anything far bigger
    bodyLimit: 5 * 1024 * 1024,
  })

  // Is the server up? The first route, and later also where the engine is
  app.get('/api/health', async () => ({ status: 'ok' }))

  return app
}
