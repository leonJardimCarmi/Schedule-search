// Rounds of sending availability (A25, steps 7.1 and 7.2b). The messages are in shared/src/api.ts.
//
//   POST /api/rounds                 { period, deadline, shifts } -> 201 Round   (owner and managers)
//   GET  /api/rounds/current         the round, and all that was sent            (owner and managers)
//   POST /api/rounds/current/close   no more sending -> 204                      (owner and managers)
//   GET  /api/my/round               the round, and what I sent                  (signed in)
//   PUT  /api/my/round               { answers, days?, note? } -> Submission     (an employee of the problem)
import type {
  ApiError,
  DayAnswer,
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
/** Hours as the problem's shifts have them: 00:00 to 23:59, and the end may be the next day (D5) */
const TIME = '^([01]\\d|2[0-3]):[0-5]\\d-([01]\\d|2[0-3]):[0-5]\\d$'
/** A round of a year at most: enough for any schedule, and a limit on a request */
const MAX_DAYS = 366
/** Hours of one day besides the shifts: "12:00-15:30 and 17:30-00:00" is two */
const MAX_HOURS = 4
/** Shifts in a round: 24 a day for a year is far more than any business, and still a limit */
const MAX_SHIFTS = MAX_DAYS * 24

const send = (reply: FastifyReply, status: number, body: ApiError) => reply.code(status).send(body)
const invalid = (reply: FastifyReply, message: string) => send(reply, 400, { error: 'invalidRequest', message })

const date = { type: 'string', pattern: DATE }
const shift = {
  type: 'object',
  additionalProperties: false,
  required: ['id', 'date', 'time'],
  properties: {
    id: { type: 'string', minLength: 1, maxLength: 64 },
    date,
    time: { type: 'string', pattern: TIME },
    name: { type: 'string', minLength: 1, maxLength: 40 },
    role: { type: 'string', minLength: 1, maxLength: 64 },
  },
}
const openBody = {
  type: 'object',
  additionalProperties: false,
  required: ['period', 'deadline', 'shifts'],
  properties: {
    period: {
      type: 'object',
      additionalProperties: false,
      required: ['start', 'end'],
      properties: { start: date, end: date },
    },
    deadline: date,
    shifts: { type: 'array', minItems: 1, maxItems: MAX_SHIFTS, items: shift },
  },
}

const answer = {
  type: 'object',
  additionalProperties: false,
  required: ['shift', 'type'],
  properties: {
    shift: { type: 'string', minLength: 1, maxLength: 64 },
    // A shift they cannot work is one they leave empty (7.2c)
    type: { enum: ['available', 'preferred'] },
  },
}
const day = {
  type: 'object',
  additionalProperties: false,
  required: ['date'],
  properties: {
    date,
    double: { type: 'boolean' },
    hours: { type: 'array', maxItems: MAX_HOURS, items: { type: 'string', pattern: TIME } },
  },
}
const sendBody = {
  type: 'object',
  additionalProperties: false,
  required: ['answers'],
  properties: {
    answers: { type: 'array', maxItems: MAX_SHIFTS, items: answer },
    days: { type: 'array', maxItems: MAX_DAYS, items: day },
    note: { type: 'string', maxLength: 500 },
  },
}

/** The first value that comes twice, if any */
function repeated(values: string[]): string | undefined {
  const seen = new Set<string>()
  return values.find((value) => seen.has(value) || !seen.add(value))
}

/** A real date of the calendar, not only of its form ("2026-02-31" is not) */
function isDate(text: string): boolean {
  const date = new Date(`${text}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text
}

const daysIn = (start: string, end: string) => (Date.parse(end) - Date.parse(start)) / (24 * 60 * 60 * 1000) + 1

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
      const { period, deadline, shifts } = request.body
      if (![period.start, period.end, deadline].every(isDate)) return invalid(reply, 'a date that does not exist')
      if (period.start > period.end) return invalid(reply, 'the period ends before it starts')
      if (daysIn(period.start, period.end) > MAX_DAYS) return invalid(reply, `a period of ${MAX_DAYS} days at most`)
      const now = new Date()
      if (deadline < today(now)) return invalid(reply, 'the last day to send has passed already')
      const outside = shifts.find((s) => !isDate(s.date) || s.date < period.start || s.date > period.end)
      if (outside) return invalid(reply, `a shift outside the period: ${outside.id}`)
      const twice = repeated(shifts.map((s) => s.id))
      if (twice) return invalid(reply, `the shift ${twice} comes twice`)

      const opened = openRound(
        db,
        request.auth!.business.id,
        { period, deadline, shifts },
        request.auth!.person.id,
        now,
      )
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

      const { answers } = request.body
      const ids = new Set(round.shifts.map((s) => s.id))
      const unknown = answers.find((a) => !ids.has(a.shift))
      if (unknown) return invalid(reply, `no shift ${unknown.shift} in the round`)
      const twice = repeated(answers.map((a) => a.shift))
      if (twice) return invalid(reply, `the shift ${twice} is answered twice`)

      const days: DayAnswer[] = []
      for (const { date, double, hours = [] } of request.body.days ?? []) {
        if (!isDate(date) || date < round.period.start || date > round.period.end) {
          return invalid(reply, `a day outside the round's period: ${date}`)
        }
        const twiceHours = repeated(hours)
        if (twiceHours) return invalid(reply, `the hours ${twiceHours} come twice on ${date}`)
        // A day with nothing to say is not kept
        if (hours.length || double) days.push({ date, ...(double && { double }), ...(hours.length && { hours }) })
      }
      const twiceDay = repeated(days.map((d) => d.date))
      if (twiceDay) return invalid(reply, `the day ${twiceDay} comes twice`)
      days.sort((a, b) => a.date.localeCompare(b.date))

      const note = request.body.note?.trim() || null
      const saved = saveSubmission(
        db,
        round.id,
        { employeeId, personId: request.auth!.person.id, answers, days, note },
        new Date(),
      )
      return saved
    },
  )
}
