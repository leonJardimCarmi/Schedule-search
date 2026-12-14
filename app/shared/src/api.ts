// What the server and the site say to each other over /api (A13, A15).
// These are the app's own messages, not the engine's contract, so they are
// written here by hand; the result itself is the contract's type.
import type { SchemaError } from './ajv.ts'
import type { Availability } from './generated/problem.ts'
import type { ProgressEvent } from './progress.ts'
import type { ScheduleSearchScheduleForCheck } from './generated/schedule.ts'
import type { ResultProblem } from './validate.ts'

/** POST /api/runs: the problem, and what the search may do */
export interface RunRequest {
  problem: unknown
  options?: RunOptions
}

export interface RunOptions {
  /** Seconds before the search stops by itself (the engine's --time-limit) */
  timeLimit?: number
}

/** The answer to POST /api/runs (201) */
export interface RunStarted {
  id: string
}

/** GET /api/runs/current */
export interface RunStatus {
  id: string
  state: 'running' | 'finished'
  /** Whether "stop" was asked for (the engine may need a moment to end) */
  stopRequested: boolean
  /** The last progress event, if any */
  latest: ProgressEvent | null
  /** Once finished: whether there is a result (GET .../result), or why not */
  outcome?: RunOutcomeKind
}

export type RunOutcomeKind = 'result' | 'failed'

/**
 * GET /api/runs/current/events (Server-Sent Events). Each progress event is
 * an SSE event named "progress", with its number as the SSE id, so a
 * browser that reconnects gets only what it missed. The last one is named
 * "end", after which the server closes the stream: the browser should then
 * close its EventSource, or it would connect again.
 */
export interface RunEnd {
  outcome: RunOutcomeKind
}

/** POST /api/check: a hand-made schedule, checked against the rules, with no search (A21) */
export interface CheckRequest {
  problem: unknown
  schedule: ScheduleSearchScheduleForCheck
}

/** POST /api/explain: could this employee also work this shift, in the hand-made schedule? */
export interface ExplainRequest extends CheckRequest {
  /** An employee's id, or full name */
  employee: number | string
  shift: string
}

/** Why the engine gave no result that can be shown */
export interface RunFailure {
  /** noOutput: it wrote nothing; notJson: not a JSON; invalidResult: not a result of the contract;
   *  timeout: a check that did not end in time, and was ended (A21) */
  reason: 'noOutput' | 'notJson' | 'invalidResult' | 'timeout'
  exitCode: number | null
  /** What the engine wrote on stderr, apart from progress */
  messages: string[]
  /** invalidResult: what is wrong with it */
  problem?: ResultProblem
}

/** Who can do what in a business (A22) */
export type Role = 'owner' | 'manager' | 'employee'

/** POST /api/auth/register: a new business, and its owner (A22). Answers 201 with Me, signed in. */
export interface RegisterRequest {
  businessName: string
  /** What employees type when they sign in: a-z, 0-9 and "-", 3 to 32 of them */
  businessCode: string
  /** The owner's name, as the app shows it */
  displayName: string
  email: string
  password: string
}

/** POST /api/auth/login, for owners and managers. Answers with Me, signed in. */
export interface LoginRequest {
  email: string
  password: string
}

/** GET /api/me: who is signed in, to which business, and as what */
export interface Me {
  person: { id: number; displayName: string; email: string | null }
  business: { id: number; name: string; code: string }
  role: Role
}

/** Why a new password was refused (weakPassword) */
export type PasswordProblem = 'tooShort' | 'tooLong' | 'common' | 'likeEmail'

/** One line of availability, as the problem file has it (D5): the same lines an employee sends (A25) */
export type AvailabilityLine = Availability

/** A shift of a round, as the employees see it: the problem's shift, with the name of the weekly template (7.2b) */
export interface RoundShift {
  /** The problem's shift id ("0103-M") */
  id: string
  date: string
  /** "HH:MM-HH:MM", as the problem's shift */
  time: string
  /** The name in the weekly template ("פתיחה"); absent when it has none */
  name?: string
  role?: string
}

/** A round of sending availability (A25, steps 7.1 and 7.2b) */
export interface Round {
  id: number
  period: { start: string; end: string }
  /** The last day to send, included (YYYY-MM-DD) */
  deadline: string
  /** Open: employees may send. Closed by the manager, or past the deadline. */
  open: boolean
  /** The shifts of the period when the round opened, in the problem's order */
  shifts: RoundShift[]
}

/**
 * What an employee answers for one shift: they can work it, or would like to
 * (7.2c, the user's choice: a shift they cannot work is one they leave empty).
 */
export interface ShiftAnswer {
  shift: string
  type: 'available' | 'preferred'
}

/** What an employee says about one day (7.2c) */
export interface DayAnswer {
  date: string
  /** A double (two shifts in a row) is fine on this day (D16) */
  double?: boolean
  /**
   * Hours they can work on this day besides the shifts they marked, "HH:MM-HH:MM"
   * (an end before the start is past midnight): the engine may put them in any
   * shift that is all inside one of them
   */
  hours?: string[]
}

/** What one employee sent */
export interface Submission {
  employeeId: number
  answers: ShiftAnswer[]
  days: DayAnswer[]
  note: string | null
  submittedAt: string
}

/** POST /api/rounds (owner and managers): a new round, with the period's shifts */
export interface OpenRoundRequest {
  period: { start: string; end: string }
  deadline: string
  shifts: RoundShift[]
}

/** GET /api/rounds/current (owner and managers): the round, and everything sent */
export interface RoundWithSubmissions {
  round: Round
  submissions: Submission[]
}

/** GET /api/my/round (an employee): the business's round, and what they sent */
export interface MyRound {
  /** The open round, or the last one; null when there has been none */
  round: Round | null
  mine: Submission | null
}

/** PUT /api/my/round (an employee): their answers for the round */
export interface SendAvailabilityRequest {
  answers: ShiftAnswer[]
  days?: DayAnswer[]
  note?: string
}

/** POST /api/auth/forgot (open): a link to choose a new password, by email (6.8) */
export interface ForgotRequest {
  email: string
}

/** GET /api/auth/reset/:token (open): whose link it is */
export interface ResetInfo {
  email: string
}

/** POST /api/auth/reset (open): the link's token and the new password */
export interface ResetRequest {
  token: string
  password: string
}

/** A person in the business (GET /api/team) */
export interface TeamMember {
  personId: number
  displayName: string
  email: string | null
  role: Role
  /** An employee's (6.6): the name they sign in with, chosen by the business */
  username: string | null
  /** An employee's: their number in the business's problem */
  employeeId: number | null
  /** pending: an employee who has not activated with their code yet (or was reset) */
  status: 'active' | 'pending'
}

/** POST /api/team/employees (owner and managers): an account for an employee of the problem */
export interface CreateEmployeeRequest {
  username: string
  employeeId: number
}

/** The answer to making or resetting an employee's account: the code to give them, shown once */
export interface EmployeeCode {
  personId: number
  /** Six digits */
  code: string
  expiresAt: string
}

/** POST /api/auth/employee-login (open) */
export interface EmployeeLoginRequest {
  businessCode: string
  username: string
  password: string
}

/** POST /api/auth/activate (open): the first sign-in with the code, choosing a password and a name */
export interface ActivateRequest {
  businessCode: string
  username: string
  code: string
  displayName: string
  password: string
}

/** One of an employee's shifts in the schedule in use */
export interface MyShift {
  shift: string
  date: string
  /** "08:00-16:00" */
  time: string
  role: string | null
  preferred: boolean
  double: boolean
}

/** GET /api/my/shifts: an employee's shifts in the schedule the business uses (6.6) */
export interface MyShifts {
  /** null: the business has no schedule in use yet */
  schedule: {
    fileName: string
    /** The chosen schedule's rank, or null for a hand-made one */
    rank: number | null
    period: { start: string; end: string }
  } | null
  /** Whether the employee is in that schedule's problem at all */
  inProblem: boolean
  shifts: MyShift[]
  /**
   * Their numbers, as the engine wrote them in the schedule (7.4, D41): the
   * period's shifts and minutes, and the shifts of each week of the layout
   * (Sunday to Saturday). null when they are not in the schedule.
   */
  summary: {
    shifts: number
    minutes: number
    weeks: { start: string; end: string; shifts: number }[]
  } | null
}

/** An invitation not used yet (step 6.5): a manager, by email, for 7 days */
export interface PendingInvite {
  id: number
  email: string
  role: 'manager'
  createdAt: string
  expiresAt: string
}

/** GET /api/team: who is in the business, and who is invited */
export interface Team {
  members: TeamMember[]
  invites: PendingInvite[]
}

/** POST /api/team/invites (the owner only) */
export interface InviteRequest {
  email: string
}

/** The answer to an invitation: the page to send, with its token. Given once, and not kept. */
export interface InviteCreated {
  invite: PendingInvite
  /** /join/<token>: the site's page that accepts it */
  path: string
}

/** GET /api/invites/:token (open): what the page of an invitation shows */
export interface InviteInfo {
  businessName: string
  email: string
  role: 'manager'
  /** There is an account with this email: joining takes its password, and nothing else */
  hasAccount: boolean
}

/** POST /api/invites/:token/accept (open). A new account gives a name and a new password. */
export interface AcceptInviteRequest {
  displayName?: string
  password: string
}

/** A business's work, kept in the server (A22, step 6.4): one document of each kind */
export const DOCUMENT_KINDS = ['draft', 'template', 'handMade', 'inUse'] as const
export type DocumentKind = (typeof DOCUMENT_KINDS)[number]

/** GET /api/documents/:kind */
export interface StoredDocument<T = unknown> {
  content: T
  /** Grows by one with every save; 0 means nothing is saved */
  version: number
  updatedAt: string
}

/** PUT /api/documents/:kind: the new content, and the version it was made from (0 if new) */
export interface SaveDocumentRequest<T = unknown> {
  content: T
  version: number
}

/** The answer to a save: the document's new version */
export interface DocumentSaved {
  version: number
}

/** Every error from /api: a code the site turns into words (A4), and English for the log */
export interface ApiError {
  error: ApiErrorCode
  message: string
  /** invalidProblem, invalidSchedule: where it does not match the contract */
  errors?: SchemaError[]
  /** engineFailed */
  failure?: RunFailure
  /** invalidField: which field of the request */
  field?: string
  /** weakPassword */
  passwordProblem?: PasswordProblem
  /** tooManyAttempts: how long to wait (also in the Retry-After header) */
  retryAfterSeconds?: number
  /** versionConflict: the version saved now, by someone else (0: deleted) */
  currentVersion?: number
}

export type ApiErrorCode =
  | 'invalidRequest' // 400: the request itself is wrong (not JSON, no problem, a bad option)
  | 'invalidProblem' // 400: the problem does not match problem.schema.json
  | 'invalidSchedule' // 400: the hand-made schedule does not match schedule.schema.json
  | 'invalidField' // 400: one field of the request is not right (field says which)
  | 'invalidDocument' // 400: a document that is not what its kind must be
  | 'weakPassword' // 400: the new password is too short, too long, or too common (passwordProblem)
  | 'notSignedIn' // 401: no session, or it has ended: sign in
  | 'wrongSignIn' // 401: the email or the password is wrong (never says which)
  | 'notAllowed' // 403: signed in, but this role may not do it
  | 'badOrigin' // 403: a request that changes something, sent from another site
  | 'noRound' // 404: no round of sending availability (or none open)
  | 'roundOpen' // 409: a round is open already; close it first
  | 'roundClosed' // 409: the round is closed, or its last day has passed
  | 'noReset' // 404: no such link to choose a password: used, ended, or replaced by a newer one
  | 'noInvite' // 404: no such invitation: used already, ended, or cancelled
  | 'notMember' // 404: no such person in this business
  | 'notFound' // 404: no such address
  | 'noDocument' // 404: nothing of this kind is saved yet
  | 'noRun' // 404: no search was started yet
  | 'runInProgress' // 409: another search is running (one at a time, A13)
  | 'notRunning' // 409: stop, but the search has already ended
  | 'stillRunning' // 409: the result, but the search has not ended yet
  | 'versionConflict' // 409: someone else saved the document in the meantime (currentVersion)
  | 'usernameTaken' // 409: another account in the business has this username
  | 'employeeHasAccount' // 409: this employee of the problem has an account already
  | 'alreadyMember' // 409: the person with this email is in the business already
  | 'emailTaken' // 409: there is already an account with this email
  | 'businessCodeTaken' // 409: another business has this code
  | 'tooManyAttempts' // 429: too many wrong passwords, or new businesses: wait (retryAfterSeconds)
  | 'tooManyChecks' // 429: too many checks at once; try again in a moment
  | 'engineFailed' // 502: the engine ended without a result
  | 'noEngine' // 503: the server has no engine (findEngine)
  | 'engineDidNotStart' // 500: the engine was found but could not be started
  | 'serverError' // 500: anything else that went wrong in the server (in its log)
