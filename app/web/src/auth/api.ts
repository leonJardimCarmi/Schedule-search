// Signing up, in and out (A22; the messages are in shared/src/api.ts)
import type { LoginRequest, Me, RegisterRequest } from '@schedule-search/shared'
import { request } from '../api/request.ts'

export const authApi = {
  me: () => request<Me>('GET', '/api/me'),
  register: (body: RegisterRequest) => request<Me>('POST', '/api/auth/register', body),
  login: (body: LoginRequest) => request<Me>('POST', '/api/auth/login', body),
  logout: () => request<null>('POST', '/api/auth/logout'),
}
