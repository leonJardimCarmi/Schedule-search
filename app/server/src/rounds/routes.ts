// Rounds of sending availability (A25, step 7.1). The messages are in shared/src/api.ts.
//
//   POST /api/rounds                 { period, deadline } -> 201 Round      (owner and managers)
//   GET  /api/rounds/current         the round, and all that was sent       (owner and managers)
//   POST /api/rounds/current/close   no more sending -> 204                 (owner and managers)
//   GET  /api/my/round               the round, and what I sent             (signed in)
//   PUT  /api/my/round               { lines, note? } -> Submission         (an employee of the problem)
import type {
  ApiError,
  AvailabilityLine,
  MyRound,
  OpenRoundRequest,
  RoundWithSubmissions,
  SendAvailabilityRequest,
} from '@schedule-search/shared'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { DatabaseSync } from 'node:sqlite'
import { managersOnly } from '../auth/guard.ts'
import { closeRound, currentRound, openRound, saveSubmission, submissionOf, submissions, today } from './store.ts'

const DATE = '^\\d{4}-\\d{2}-\\d{2}$'
const TIME = '^\\d{2}:\\d{2}-\\d{2}:\\d{2}$'
/** A round of a year at most: enough for any schedule, and a limit on a request */
const MAX_DAYS = 366

const send = (reply: FastifyReply, status: number, body: ApiError) => reply.code(status).send(body)
const invalid = (reply: FastifyReply, message: string) => send(reply, 400, { error: 'invalidRequest', message })

const openBody = {
  type: 'object',
  additionalProperties: false,
  required: ['period', 'deadline'],
  properties: {
    period: {
      type: 'object',
      additionalProperties: false,
      required: ['start', 'end'],
      properties: { start: { type: 'string', pattern: DATE }, end: { type: 'string', pattern: DATE } },
    },
    deadline: { type: 'string', pattern: DATE },
  },
}

// The same line as the problem file's availability (D5, contract/problem.schema.json)
const line = {
  type: 'object',
  additionalProperties: false,
  required: ['date', 'type'],
  properties: {
    date: { type: 'string', pattern: DATE },
    time: { type: 'string', pattern: TIME },
    type: { enum: ['available', 'preferred', 'unavailable'] },
    double: { type: 'boolean' },
  },
}
const sendBody = {
  type: 'object',
  additionalProperties: false,
  required: ['lines'],
  properties: {
    lines: { type: 'array', maxItems: MAX_DAYS * 4, items: line },
    note: { type: 'string', maxLength: 500 },
  },
}

/** A real date of the calendar, not only of its form ("2026-02-31" is not) */
function isDate(text: string): boolean {
  const date = new Date(`${text}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text
}

const days = (start: string, end: string) => (Date.parse(end) - Date.parse(start)) / (24 * 60 * 60 * 1000) + 1

/** The signed-in person's number in the business's problem, if they are an employee of it */
function employeeIdOf(db: DatabaseSync, request: FastifyRequest): number | null {
  const row = db
    .prepare('SELECT employee_id FROM memberships WHERE business_id = ? AND person_id = ?')
    .get(request.auth!.business.id, request.auth!.person.id)
  return row?.employee_id == null ? null : Number(row.employee_id)
}

export function roundRoutes(app: FastifyInstance, db: DatabaseSync) {
  const manage = { preValidation: managersOnly }

  app.post<{ Body: OpenRoundRequest }>(
    '/api/rounds',
    { ...manage, schema: { body: openBody } },
    async (request, reply) => {
      const { period, deadline } = request.body
      if (![period.start, period.end, deadline].every(isDate)) return invalid(reply, 'a date that does not exist')
      if (period.start > period.end) return invalid(reply, 'the period ends before it starts')
      if (days(period.start, period.end) > MAX_DAYS) return invalid(reply, `a period of ${MAX_DAYS} days at most`)
      const now = new Date()
      if (deadline < today(now)) return invalid(reply, 'the last day to send has passed already')

      const opened = openRound(db, request.auth!.business.id, { period, deadline }, request.auth!.person.id, now)
      if (!opened.ok)
        return send(reply, 409, { error: 'roundOpen', message: 'a round is open already; close it first' })
      return reply.code(201).send(opened.round)
    },
  )

  app.get('/api/rounds/current', manage, async (request, reply) => {
    const round = currentRound(db, request.auth!.business.id, new Date())
    if (!round) return send(reply, 404, { error: 'noRound', message: 'no round yet' })
    const body: RoundWithSubmissions = { round, submissions: submissions(db, round.id) }
    return body
  })

  app.post('/api/rounds/current/close', manage, async (request, reply) => {
    if (!closeRound(db, request.auth!.business.id, new Date())) {
      return send(reply, 404, { error: 'noRound', message: 'no open round' })
    }
    return reply.code(204).send()
  })

  app.get('/api/my/round', async (request) => {
    const round = currentRound(db, request.auth!.business.id, new Date())
    const employeeId = employeeIdOf(db, request)
    const body: MyRound = {
      round,
      mine: round && employeeId !== null ? submissionOf(db, round.id, employeeId) : null,
    }
    return body
  })

  // Before the body is looked at, as every permission (6.2): who asks comes first
  async function employeeOfProblem(request: FastifyRequest, reply: FastifyReply) {
    if (employeeIdOf(db, request) === null) {
      return send(reply, 403, { error: 'notAllowed', message: 'only an employee of the problem sends availability' })
    }
  }

  app.put<{ Body: SendAvailabilityRequest }>(
    '/api/my/round',
    { preValidation: employeeOfProblem, schema: { body: sendBody } },
    async (request, reply) => {
      const employeeId = employeeIdOf(db, request)!
      const round = currentRound(db, request.auth!.business.id, new Date())
      if (!round) return send(reply, 404, { error: 'noRound', message: 'no round to send to' })
      if (!round.open) return send(reply, 409, { error: 'roundClosed', message: 'the round is closed' })

      const lines: AvailabilityLine[] = request.body.lines
      const outside = lines.find((l) => !isDate(l.date) || l.date < round.period.start || l.date > round.period.end)
      if (outside) return invalid(reply, `a line outside the round's period: ${outside.date}`)
      const note = request.body.note?.trim() || null
      const saved = saveSubmission(
        db,
        round.id,
        { employeeId, personId: request.auth!.person.id, lines, note },
        new Date(),
      )
      return saved
    },
  )
}
