// render() for tests: the component inside the same providers as the real
// app (right to left, our theme), so tests see what the user sees.
import { render as testingLibraryRender } from '@testing-library/react'
import type { ReactNode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { OpenedResultProvider } from '../load/OpenedResultProvider.tsx'
import { HandMadeProvider } from '../manual/HandMadeProvider.tsx'
import { DraftProvider } from '../problem/DraftProvider.tsx'
import { routes } from '../routes.ts'
import { Providers } from './Providers.tsx'

export function render(ui: ReactNode) {
  return testingLibraryRender(ui, { wrapper: Providers })
}

/** The whole app, opened at an address, as a user who typed it: the same
 *  routes and the same providers as the real app (App.tsx). */
export function renderApp(path = '/') {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const result = render(
    <OpenedResultProvider>
      <DraftProvider>
        <HandMadeProvider>
          <RouterProvider router={router} />
        </HandMadeProvider>
      </DraftProvider>
    </OpenedResultProvider>,
  )
  return { ...result, router }
}
