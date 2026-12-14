// Signing up, in and out (A22; the messages are in shared/src/api.ts)
import type {
  ActivateRequest,
  EmployeeLoginRequest,
  ForgotRequest,
  LoginRequest,
  Me,
  RegisterRequest,
  ResetInfo,
  ResetRequest,
} from '@schedule-search/shared'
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
  /** "Forgot my password" (6.8): always the same answer */
  forgot: (body: ForgotRequest) => request<null>('POST', '/api/auth/forgot', body),
  resetInfo: (token: string) => request<ResetInfo>('GET', `/api/auth/reset/${encodeURIComponent(token)}`),
  reset: (body: ResetRequest) => request<null>('POST', '/api/auth/reset', body),
}
