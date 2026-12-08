import { Center, Paper, Stack, Title } from '@mantine/core'
import { Navigate, Outlet, useLocation } from 'react-router'
import { returnTo, useAuth } from './authContext.ts'

/** The frame of signing in and up: the app's name and a card. Someone signed in goes on. */
export function AuthLayout() {
  const { state } = useAuth()
  const location = useLocation()
  if (state.status === 'signedIn') return <Navigate to={returnTo(location.state)} replace />

  return (
    <Center mih="100vh" p="md">
      <Stack w="100%" maw={420}>
        <Title order={1} size="h2" ta="center">
          סידור משמרות
        </Title>
        <Paper withBorder p="lg" radius="md">
          <Outlet />
        </Paper>
      </Stack>
    </Center>
  )
}
