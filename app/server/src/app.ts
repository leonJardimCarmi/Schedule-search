// The server's routes (A13). buildApp() makes the server without starting
// it, so the tests can send it requests with app.inject(), with no network.
import type { ApiError } from '@schedule-search/shared'
import Fastify, { type FastifyError, type FastifyInstance } from 'fastify'
import type { EngineLookup } from './engine/findEngine.ts'
import { createChecker } from './runs/checker.ts'
import { checkRoutes } from './runs/checkRoutes.ts'
import { createRunner } from './runs/runner.ts'
import { runRoutes } from './runs/routes.ts'
import { isPageRequest, sendIndex, serveWeb } from './web.ts'

export interface AppOptions {
  logger?: boolean
  /** Where the engine is (findEngine). Without one, the server says it is missing. */
  engine?: EngineLookup
  /** The built site's folder (web/dist), to serve it too (A17). Without one, only /api. */
  webRoot?: string
  /** How long a check of a hand-made schedule may take (A21); tests make it short */
  checkTimeoutMs?: number
}

export function buildApp({
  logger = false,
  engine = { found: false, tried: [] },
  webRoot,
  checkTimeoutMs,
}: AppOptions = {}): FastifyInstance {
  const app = Fastify({
    logger,
    // A problem for a month with its availability is well under 1 MB.
    bodyLimit: 5 * 1024 * 1024,
    // Fastify's own checks of a request (route schemas) quietly remove
    // fields that are not allowed, and turn "30" into 30. Here a request
    // that is not exactly right is refused instead (A15).
    ajv: { customOptions: { removeAdditional: false, coerceTypes: false } },
  })

  if (webRoot) serveWeb(app, webRoot)

  // Every error is an ApiError (shared/src/api.ts), also those Fastify finds
  // itself: a body that is not JSON, or does not match a route's schema.
  // An address that is not found is a page of the site, when there is one.
  app.setNotFoundHandler((request, reply) => {
    if (webRoot && isPageRequest(request)) return sendIndex(reply)
    const body: ApiError = { error: 'notFound', message: `no such address: ${request.method} ${request.url}` }
    return reply.code(404).send(body)
  })
  app.setErrorHandler((error: FastifyError, request, reply) => {
    const status = error.statusCode ?? 500
    if (status >= 500) request.log.error(error)
    const body: ApiError =
      status < 500
        ? { error: 'invalidRequest', message: error.message }
        : { error: 'serverError', message: 'something went wrong in the server' }
    return reply.code(status).send(body)
  })

  // Whether the server is up, and whether it can run searches. Where the
  // engine is stays in the server's log: a page has no need for the path.
  app.get('/api/health', async () => ({ status: 'ok', engine: engine.found ? 'found' : 'missing' }))

  const runner = engine.found ? createRunner(engine.command) : null
  runRoutes(app, runner)
  checkRoutes(app, engine.found ? createChecker(engine.command, { timeoutMs: checkTimeoutMs }) : null)
  // Before the server closes: a search that runs is ended, which also ends
  // its event streams, so nothing keeps the server from closing.
  app.addHook('preClose', async () => runner?.close())

  return app
}
