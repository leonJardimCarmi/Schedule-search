import { createBrowserRouter, RouterProvider } from 'react-router'
import { AuthProvider } from './auth/AuthProvider.tsx'
import { routes } from './routes.ts'

const router = createBrowserRouter(routes)

/** Who is signed in, outside the router, so it stays from page to page. The
 *  business's work is loaded once signed in (documents/BusinessData.tsx). */
export default function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  )
}
