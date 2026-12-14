import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ApiRequestError, SIGNED_OUT_EVENT } from '../api/request.ts'
import { forgetOffline } from '../employee/offline.ts'
import { authApi } from './api.ts'
import { AuthContext, type Auth, type AuthState } from './authContext.ts'

/**
 * Asks the server who is signed in when the site opens, and listens for a
 * session that ended. `initial` skips the question: for the tests.
 */
export function AuthProvider({ children, initial }: { children: ReactNode; initial?: AuthState }) {
  const [state, setState] = useState<AuthState>(initial ?? { status: 'checking' })
  const [asked, setAsked] = useState(0)

  useEffect(() => {
    if (initial && asked === 0) return
    let current = true
    authApi.me().then(
      (me) => current && setState({ status: 'signedIn', me }),
      (error: unknown) => {
        if (!current) return
        const reached = error instanceof ApiRequestError && error.status !== 0
        setState(reached ? { status: 'signedOut' } : { status: 'noServer' })
      },
    )
    return () => {
      current = false
    }
  }, [initial, asked])

  // Any request that finds the session gone (api/request.ts)
  useEffect(() => {
    // The server ended the session: what the phone kept for offline goes too (7.5)
    const signedOut = () => {
      forgetOffline()
      setState({ status: 'signedOut' })
    }
    window.addEventListener(SIGNED_OUT_EVENT, signedOut)
    return () => window.removeEventListener(SIGNED_OUT_EVENT, signedOut)
  }, [])

  const signOut = useCallback(async () => {
    // Out on this side too, even if the server could not be told
    await authApi.logout().catch(() => {})
    forgetOffline()
    setState({ status: 'signedOut' })
  }, [])

  const auth = useMemo<Auth>(
    () => ({
      state,
      signedIn: (me) => setState({ status: 'signedIn', me }),
      signOut,
      recheck: () => {
        setState({ status: 'checking' })
        setAsked((n) => n + 1)
      },
    }),
    [state, signOut],
  )
  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>
}
