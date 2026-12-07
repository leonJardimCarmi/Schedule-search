import { createBrowserRouter, RouterProvider } from 'react-router'
import { OpenedResultProvider } from './load/OpenedResultProvider.tsx'
import { HandMadeProvider } from './manual/HandMadeProvider.tsx'
import { DraftProvider } from './problem/DraftProvider.tsx'
import { routes } from './routes.ts'

const router = createBrowserRouter(routes)

/** The open file and the problem being built outside the router, so they
 *  stay from page to page. */
export default function App() {
  return (
    <OpenedResultProvider>
      <DraftProvider>
        <HandMadeProvider>
          <RouterProvider router={router} />
        </HandMadeProvider>
      </DraftProvider>
    </OpenedResultProvider>
  )
}
