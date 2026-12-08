// The search API (A13, A15). The messages are in shared/src/api.ts.
//
//   POST /api/runs                  start a search: { problem, options? }  -> 201 { id }
//   GET  /api/runs/current          where it stands                        -> RunStatus
//   GET  /api/runs/current/events   its progress, live (Server-Sent Events)
//   POST /api/runs/current/stop     ask it to stop                         -> 202 RunStatus
//   GET  /api/runs/current/result   its result, once it has ended          -> the contract's result
import type { ApiError, ApiErrorCode, RunRequest, RunStarted } from '@schedule-search/shared'
import { checkProblem } from '@schedule-search/shared/problem'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { managersOnly } from '../auth/guard.ts'
import { RunInProgressError, type RunMessage, type Runner } from './runner.ts'

/** The most seconds a search may be given (an hour) */
export const MAX_TIME_LIMIT = 3600

// The request's shape, checked by Fastify before the handler runs. The
// problem inside it is checked against the contract's schema in the handler.
const runRequestSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['problem'],
  properties: {
    problem: {},
    options: {
      type: 'object',
      additionalProperties: false,
      properties: { timeLimit: { type: 'number', exclusiveMinimum: 0, maximum: MAX_TIME_LIMIT } },
    },
  },
}

export function sendError(reply: FastifyReply, status: number, body: ApiError) {
  return reply.code(status).send(body)
}

const error = (error: ApiErrorCode, message: string): ApiError => ({ error, message })

export function runRoutes(app: FastifyInstance, runner: Runner | null) {
  // The last search, if this business started it: another business's search
  // is not even said to exist (A22).
  const currentFor = (request: FastifyRequest) => {
    const run = runner?.current()
    return run && run.businessId === request.auth?.business.id ? run : null
  }

  app.post<{ Body: RunRequest }>(
    '/api/runs',
    { schema: { body: runRequestSchema }, preValidation: managersOnly },
    async (request, reply) => {
      if (!runner) {
        return sendError(reply, 503, error('noEngine', 'the server has no engine: build it, or set ENGINE_PATH'))
      }

      const check = checkProblem(request.body.problem)
      if (!check.ok) {
        return sendError(reply, 400, {
          ...error('invalidProblem', 'the problem does not match problem.schema.json'),
          errors: check.errors,
        })
      }

      try {
        const run = await runner.start(request.auth!.business.id, check.problem, request.body.options)
        request.log.info({ run: run.id }, 'search started')
        const body: RunStarted = { id: run.id }
        return reply.code(201).send(body)
      } catch (startError) {
        if (startError instanceof RunInProgressError) {
          return sendError(reply, 409, error('runInProgress', 'another search is running'))
        }
        request.log.error(startError)
        return sendError(reply, 500, error('engineDidNotStart', 'the engine could not be started'))
      }
    },
  )

  app.get('/api/runs/current', { preValidation: managersOnly }, async (request, reply) => {
    const run = currentFor(request)
    if (!run) return sendError(reply, 404, error('noRun', 'no search was started yet'))
    return run.status()
  })

  app.post('/api/runs/current/stop', { preValidation: managersOnly }, async (request, reply) => {
    const run = currentFor(request)
    if (!run) return sendError(reply, 404, error('noRun', 'no search was started yet'))
    if (!run.stop()) return sendError(reply, 409, error('notRunning', 'the search has already ended'))
    // 202 Accepted: asked; the engine ends within a moment, and "end" comes on the events
    return reply.code(202).send(run.status())
  })

  app.get('/api/runs/current/result', { preValidation: managersOnly }, async (request, reply) => {
    const run = currentFor(request)
    if (!run) return sendError(reply, 404, error('noRun', 'no search was started yet'))
    if (!run.outcome) return sendError(reply, 409, error('stillRunning', 'the search has not ended yet'))
    if (run.outcome.kind === 'failed') {
      return sendError(reply, 502, {
        ...error('engineFailed', 'the engine ended without a result'),
        failure: run.outcome.failure,
      })
    }
    return run.outcome.result
  })

  app.get('/api/runs/current/events', { preValidation: managersOnly }, (request, reply) => {
    const run = currentFor(request)
    if (!run) return sendError(reply, 404, error('noRun', 'no search was started yet'))

    // A stream that stays open: Fastify hands the response over to this
    // route (hijack), which writes the SSE format itself.
    reply.hijack()
    const response = reply.raw
    response.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache',
      connection: 'keep-alive',
    })
    // A browser that reconnects says the last event it got (Last-Event-ID)
    const lastId = Number(request.headers['last-event-id'])
    const from = Number.isInteger(lastId) ? lastId + 1 : 0

    const stopListening = run.listen((message) => {
      response.write(toSse(message))
      if (message.type === 'end') response.end()
    }, from)
    request.raw.on('close', stopListening)
  })
}

/** One message in the SSE format: named lines, and an empty line at the end */
export function toSse(message: RunMessage): string {
  return message.type === 'progress'
    ? `event: progress\nid: ${message.id}\ndata: ${JSON.stringify(message.event)}\n\n`
    : `event: end\ndata: ${JSON.stringify({ outcome: message.outcome })}\n\n`
}
