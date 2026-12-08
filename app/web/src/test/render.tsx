// render() for tests: the component inside the same providers as the real
// app (right to left, our theme), so tests see what the user sees.
import { render as testingLibraryRender } from '@testing-library/react'
import type { Me } from '@schedule-search/shared'
import type { ReactNode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { AuthProvider } from '../auth/AuthProvider.tsx'
import type { AuthState } from '../auth/authContext.ts'
import { OpenedResultProvider } from '../load/OpenedResultProvider.tsx'
import { HandMadeProvider } from '../manual/HandMadeProvider.tsx'
import { DraftProvider } from '../problem/DraftProvider.tsx'
import { routes } from '../routes.ts'
import { Providers } from './Providers.tsx'

export function render(ui: ReactNode) {
  return testingLibraryRender(ui, { wrapper: Providers })
}

/** The owner the tests are signed in as, unless a test says otherwise */
export const TEST_ME: Me = {
  person: { id: 1, displayName: 'Dana', email: 'dana@example.com' },
  business: { id: 1, name: 'Cafe', code: 'cafe-tlv' },
  role: 'owner',
}

/** The whole app, opened at an address, as a user who typed it: the same
 *  routes and the same providers as the real app (App.tsx). Signed in as
 *  TEST_ME, unless `auth` says otherwise; with `auth: null`, the app asks
 *  the server, as the real one does. */
export function renderApp(
  path = '/',
  { auth = { status: 'signedIn', me: TEST_ME } }: { auth?: AuthState | null } = {},
) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const result = render(
    <AuthProvider initial={auth ?? undefined}>
      <OpenedResultProvider>
        <DraftProvider>
          <HandMadeProvider>
            <RouterProvider router={router} />
          </HandMadeProvider>
        </DraftProvider>
      </OpenedResultProvider>
    </AuthProvider>,
  )
  return { ...result, router }
}
