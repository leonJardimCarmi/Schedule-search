// What the signed-in employee asks the server (the messages are in shared/src/api.ts)
import type { MyRound, MyShifts, SendAvailabilityRequest, Submission } from '@schedule-search/shared'
import { request } from '../api/request.ts'

export const myApi = {
  /** Their shifts in the schedule in use (6.6) */
  shifts: () => request<MyShifts>('GET', '/api/my/shifts'),
  /** The open round, or the last one, and what they sent to it (7.1) */
  round: () => request<MyRound>('GET', '/api/my/round'),
  /** Sends their availability: instead of what they sent before to the same round */
  send: (body: SendAvailabilityRequest) => request<Submission>('PUT', '/api/my/round', body),
}
