import { createBrowserRouter, RouterProvider } from 'react-router'
import { OpenedResultProvider } from './load/OpenedResultProvider.tsx'
import { routes } from './routes.ts'

const router = createBrowserRouter(routes)

/** The open file outside the router, so it stays open from page to page. */
export default function App() {
  return (
    <OpenedResultProvider>
      <RouterProvider router={router} />
    </OpenedResultProvider>
  )
}
