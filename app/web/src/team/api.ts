// The people of the business, and invitations (A22, step 6.5; the messages are in shared/src/api.ts)
import type { AcceptInviteRequest, InviteCreated, InviteInfo, Me, Team } from '@schedule-search/shared'
import { request } from '../api/request.ts'

export const teamApi = {
  team: () => request<Team>('GET', '/api/team'),
  invite: (email: string) => request<InviteCreated>('POST', '/api/team/invites', { email }),
  cancelInvite: (id: number) => request<null>('DELETE', `/api/team/invites/${id}`),
  remove: (personId: number) => request<null>('DELETE', `/api/team/members/${personId}`),
  /** The token is part of the address, so it is made safe for one */
  inviteInfo: (token: string) => request<InviteInfo>('GET', `/api/invites/${encodeURIComponent(token)}`),
  accept: (token: string, body: AcceptInviteRequest) =>
    request<Me>('POST', `/api/invites/${encodeURIComponent(token)}/accept`, body),
}
