// The manager's side of the rounds (A25, step 7.3; the messages are in shared/src/api.ts)
import type { OpenRoundRequest, Round, RoundWithSubmissions } from '@schedule-search/shared'
import { request } from '../api/request.ts'

export const roundsApi = {
  /** The open round, or the last one, with everything sent to it (404 noRound before the first) */
  current: () => request<RoundWithSubmissions>('GET', '/api/rounds/current'),
  open: (body: OpenRoundRequest) => request<Round>('POST', '/api/rounds', body),
  close: () => request<null>('POST', '/api/rounds/current/close'),
}
