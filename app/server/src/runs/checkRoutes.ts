// The checks of a hand-made schedule (A21). The messages are in shared/src/api.ts.
//
//   POST /api/check     { problem, schedule }                    -> the contract's result, with "manual"
//   POST /api/explain   { problem, schedule, employee, shift }   -> the result, with "explanation"
import type { ApiError, CheckRequest, ExplainRequest } from '@schedule-search/shared'
import { checkProblem, checkScheduleFile } from '@schedule-search/shared/problem'
import type { FastifyInstance, FastifyReply } from 'fastify'
import { managersOnly } from '../auth/guard.ts'
import type { Checker, CheckRequestParts } from './checker.ts'
import { sendError } from './routes.ts'

const checkBody = {
  type: 'object',
  additionalProperties: false,
  required: ['problem', 'schedule'],
  properties: { problem: {}, schedule: {} },
}

const explainBody = {
  ...checkBody,
  required: ['problem', 'schedule', 'employee', 'shift'],
  properties: {
    ...checkBody.properties,
    employee: { oneOf: [{ type: 'integer' }, { type: 'string', minLength: 1, maxLength: 200 }] },
    shift: { type: 'string', minLength: 1, maxLength: 200 },
  },
}

export function checkRoutes(app: FastifyInstance, checker: Checker | null) {
  // Owners and managers only (A22)
  const manage = { preValidation: managersOnly }
  app.post<{ Body: CheckRequest }>('/api/check', { schema: { body: checkBody }, ...manage }, (request, reply) =>
    answer(reply, checker, request.body),
  )
  app.post<{ Body: ExplainRequest }>('/api/explain', { schema: { body: explainBody }, ...manage }, (request, reply) => {
    const { employee, shift, ...rest } = request.body
    return answer(reply, checker, rest, { employee, shift })
  })
}

async function answer(
  reply: FastifyReply,
  checker: Checker | null,
  { problem, schedule }: CheckRequest,
  explain?: CheckRequestParts['explain'],
) {
  if (!checker) return sendError(reply, 503, error('noEngine', 'the server has no engine: build it, or set ENGINE_PATH'))
  const problemCheck = checkProblem(problem)
  if (!problemCheck.ok) {
    return sendError(reply, 400, { ...error('invalidProblem', 'the problem does not match problem.schema.json'), errors: problemCheck.errors })
  }
  const scheduleCheck = checkScheduleFile(schedule)
  if (!scheduleCheck.ok) {
    return sendError(reply, 400, {
      ...error('invalidSchedule', 'the schedule does not match schedule.schema.json'),
      errors: scheduleCheck.errors,
    })
  }

  const outcome = await checker.check({ problem: problemCheck.problem, schedule: scheduleCheck.schedule, explain })
  if (outcome.kind === 'busy') return sendError(reply, 429, error('tooManyChecks', 'too many checks at once'))
  if (outcome.kind === 'failed') {
    return sendError(reply, 502, { ...error('engineFailed', 'the engine ended without a result'), failure: outcome.failure })
  }
  return outcome.result
}

const error = (code: ApiError['error'], message: string): ApiError => ({ error: code, message })
