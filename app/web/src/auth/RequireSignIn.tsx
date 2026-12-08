import { Button, Center, Loader, Stack, Text } from '@mantine/core'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from './authContext.ts'

/**
 * The whole app is behind signing in (the user's choice, A22). Without a
 * session, the sign-in page, which comes back here after.
 */
export function RequireSignIn() {
  const { state, recheck } = useAuth()
  const location = useLocation()

  switch (state.status) {
    case 'checking':
      return (
        <Center h="100vh">
          <Loader aria-label="בודק את החיבור" />
        </Center>
      )
    case 'noServer':
      return (
        <Center h="100vh">
          <Stack align="center">
            <Text>אין חיבור לשרת. האם הוא רץ? (npm run dev:server)</Text>
            <Button onClick={recheck}>נסה שוב</Button>
          </Stack>
        </Center>
      )
    case 'signedOut':
      return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
    case 'signedIn':
      return <Outlet />
  }
}
