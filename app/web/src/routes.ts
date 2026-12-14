// The app's pages and their addresses (A10). Data mode of React Router:
// the routes live here, outside the components, so a test can open any
// address with createMemoryRouter and the app with createBrowserRouter.
import { Navigate, type RouteObject } from 'react-router'
import { createElement } from 'react'
import { AuthLayout } from './auth/AuthLayout.tsx'
import { LoginPage } from './auth/LoginPage.tsx'
import { RequireSignIn } from './auth/RequireSignIn.tsx'
import { SignUpPage } from './auth/SignUpPage.tsx'
import { ActivatePage } from './auth/ActivatePage.tsx'
import { ForgotPage } from './auth/ForgotPage.tsx'
import { ResetPage } from './auth/ResetPage.tsx'
import { BusinessData } from './documents/BusinessData.tsx'
import { JoinPage } from './team/JoinPage.tsx'
import { TeamPage } from './team/TeamPage.tsx'
import { AppLayout } from './layout/AppLayout.tsx'
import { AvailabilityTab } from './pages/builder/AvailabilityTab.tsx'
import { BuildLayout } from './pages/builder/BuildLayout.tsx'
import { EditTab } from './pages/builder/EditTab.tsx'
import { EmployeesTab } from './pages/builder/EmployeesTab.tsx'
import { PeriodTab } from './pages/builder/PeriodTab.tsx'
import { RulesTab } from './pages/builder/RulesTab.tsx'
import { RunTab } from './pages/builder/RunTab.tsx'
import { ShiftsTab } from './pages/builder/ShiftsTab.tsx'
import { HomePage } from './pages/HomePage.tsx'
import { NotFoundPage } from './pages/NotFoundPage.tsx'
import { SchedulePage } from './pages/SchedulePage.tsx'
import { SchedulesPage } from './pages/SchedulesPage.tsx'

export const routes: RouteObject[] = [
  // An invitation's page (6.5): open to anyone with the link, signed in or not
  { path: 'join/:token', Component: JoinPage },
  // The link from a "forgot my password" email (6.8): open, signed in or not
  { path: 'reset/:token', Component: ResetPage },
  // Signing in and up: the only pages without a session (A22)
  {
    Component: AuthLayout,
    children: [
      { path: 'login', Component: LoginPage },
      { path: 'signup', Component: SignUpPage },
      // An employee's first sign-in, with the code from the manager (6.6)
      { path: 'activate', Component: ActivatePage },
      { path: 'forgot', Component: ForgotPage },
    ],
  },
  {
    // Everything else is behind signing in (the user's choice), with the
    // business's work loaded from its account (step 6.4)
    Component: RequireSignIn,
    children: [
      {
        Component: BusinessData,
        children: [
          {
            path: '/',
            Component: AppLayout,
            children: [
              { index: true, Component: HomePage },
              { path: 'schedules', Component: SchedulesPage },
              { path: 'schedules/:rank', Component: SchedulePage },
              { path: 'team', Component: TeamPage },
              {
                // "בניית סידור" (stage 4, A18): a tab per address
                path: 'build',
                Component: BuildLayout,
                children: [
                  { index: true, element: createElement(Navigate, { to: 'period', replace: true }) },
                  { path: 'period', Component: PeriodTab },
                  { path: 'employees', Component: EmployeesTab },
                  { path: 'shifts', Component: ShiftsTab },
                  { path: 'availability', Component: AvailabilityTab },
                  { path: 'rules', Component: RulesTab },
                  { path: 'run', Component: RunTab },
                  { path: 'edit', Component: EditTab },
                ],
              },
              // The address of step 3.4, before the page had tabs
              { path: 'run', element: createElement(Navigate, { to: '/build/run', replace: true }) },
              { path: '*', Component: NotFoundPage },
            ],
          },
        ],
      },
    ],
  },
]
