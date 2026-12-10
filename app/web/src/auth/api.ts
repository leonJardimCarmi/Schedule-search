// Signing up, in and out (A22; the messages are in shared/src/api.ts)
import type { ActivateRequest, EmployeeLoginRequest, LoginRequest, Me, RegisterRequest } from '@schedule-search/shared'
import { request } from '../api/request.ts'

export const authApi = {
  me: () => request<Me>('GET', '/api/me'),
  register: (body: RegisterRequest) => request<Me>('POST', '/api/auth/register', body),
  login: (body: LoginRequest) => request<Me>('POST', '/api/auth/login', body),
  logout: () => request<null>('POST', '/api/auth/logout'),
  /** An employee: the business's code, a username and a password (6.6) */
  employeeLogin: (body: EmployeeLoginRequest) => request<Me>('POST', '/api/auth/employee-login', body),
  /** An employee's first sign-in, with the code from the manager */
  activate: (body: ActivateRequest) => request<Me>('POST', '/api/auth/activate', body),
}
