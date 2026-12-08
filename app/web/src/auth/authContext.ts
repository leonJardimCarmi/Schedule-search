// Who is signed in, shared by every page (A22). The server is the source of
// truth: the site asks it (GET /api/me) when it opens, and keeps nothing of
// the session itself; the cookie is not readable by the page (httpOnly).
import type { Me } from '@schedule-search/shared'
import { createContext, useContext } from 'react'

export type AuthState =
  | { status: 'checking' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; me: Me }
  /** The server did not answer: no sign-in page, since it would not work either */
  | { status: 'noServer' }

export interface Auth {
  state: AuthState
  /** After signing up or in: the server's answer is who it is */
  signedIn(me: Me): void
  signOut(): Promise<void>
  /** Asks the server again (after "no server") */
  recheck(): void
}

export const AuthContext = createContext<Auth | null>(null)

export function useAuth(): Auth {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth outside AuthProvider')
  return auth
}

/** Who is signed in, where only a signed-in page can be (inside RequireSignIn) */
export function useMe(): Me {
  const { state } = useAuth()
  if (state.status !== 'signedIn') throw new Error('useMe when no one is signed in')
  return state.me
}

/** Where to go after signing in: the page that asked, or the main page */
export function returnTo(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from
  // Only a path of this site: never another site's address
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/'
}
