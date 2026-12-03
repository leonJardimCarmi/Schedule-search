// The app's pages and their addresses (A10). Data mode of React Router:
// the routes live here, outside the components, so a test can open any
// address with createMemoryRouter and the app with createBrowserRouter.
import type { RouteObject } from 'react-router'
import { AppLayout } from './layout/AppLayout.tsx'
import { HomePage } from './pages/HomePage.tsx'
import { NotFoundPage } from './pages/NotFoundPage.tsx'
import { RunPage } from './pages/RunPage.tsx'
import { SchedulePage } from './pages/SchedulePage.tsx'
import { SchedulesPage } from './pages/SchedulesPage.tsx'

export const routes: RouteObject[] = [
  {
    path: '/',
    Component: AppLayout,
    children: [
      { index: true, Component: HomePage },
      { path: 'schedules', Component: SchedulesPage },
      { path: 'schedules/:rank', Component: SchedulePage },
      { path: 'run', Component: RunPage },
      { path: '*', Component: NotFoundPage },
    ],
  },
]
