import { Navigate, Outlet, useLocation } from 'react-router'
import { AuthFrame } from './AuthFrame.tsx'
import { returnTo, useAuth } from './authContext.ts'

/** The frame of signing in and up. Someone signed in goes on. */
export function AuthLayout() {
  const { state } = useAuth()
  const location = useLocation()
  if (state.status === 'signedIn') return <Navigate to={returnTo(location.state)} replace />
  return (
    <AuthFrame>
      <Outlet />
    </AuthFrame>
  )
}
