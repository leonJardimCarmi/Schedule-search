import { createBrowserRouter, RouterProvider } from 'react-router'
import { AuthProvider } from './auth/AuthProvider.tsx'
import { OpenedResultProvider } from './load/OpenedResultProvider.tsx'
import { HandMadeProvider } from './manual/HandMadeProvider.tsx'
import { DraftProvider } from './problem/DraftProvider.tsx'
import { routes } from './routes.ts'

const router = createBrowserRouter(routes)

/** Who is signed in, the open file and the problem being built outside the
 *  router, so they stay from page to page. */
export default function App() {
  return (
    <AuthProvider>
      <OpenedResultProvider>
        <DraftProvider>
          <HandMadeProvider>
            <RouterProvider router={router} />
          </HandMadeProvider>
        </DraftProvider>
      </OpenedResultProvider>
    </AuthProvider>
  )
}
