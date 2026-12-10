// The people of the business, and invitations (A22, step 6.5; the messages are in shared/src/api.ts)
import type {
  AcceptInviteRequest,
  CreateEmployeeRequest,
  EmployeeCode,
  InviteCreated,
  InviteInfo,
  Me,
  MyShifts,
  Team,
} from '@schedule-search/shared'
import { request } from '../api/request.ts'

export const teamApi = {
  team: () => request<Team>('GET', '/api/team'),
  invite: (email: string) => request<InviteCreated>('POST', '/api/team/invites', { email }),
  cancelInvite: (id: number) => request<null>('DELETE', `/api/team/invites/${id}`),
  remove: (personId: number) => request<null>('DELETE', `/api/team/members/${personId}`),
  /** An account for an employee of the problem (6.6): the code to give them */
  createEmployee: (body: CreateEmployeeRequest) => request<EmployeeCode>('POST', '/api/team/employees', body),
  /** A new code for an employee who forgot their password */
  resetEmployee: (personId: number) => request<EmployeeCode>('POST', `/api/team/employees/${personId}/reset`),
  /** The signed-in employee's shifts in the schedule in use */
  myShifts: () => request<MyShifts>('GET', '/api/my/shifts'),
  /** The token is part of the address, so it is made safe for one */
  inviteInfo: (token: string) => request<InviteInfo>('GET', `/api/invites/${encodeURIComponent(token)}`),
  accept: (token: string, body: AcceptInviteRequest) =>
    request<Me>('POST', `/api/invites/${encodeURIComponent(token)}/accept`, body),
}
