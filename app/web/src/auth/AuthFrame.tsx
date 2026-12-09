import { Center, Paper, Stack, Title } from '@mantine/core'
import type { ReactNode } from 'react'

/** The frame of the pages outside the app: its name, and a card */
export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <Center mih="100vh" p="md">
      <Stack w="100%" maw={420}>
        <Title order={1} size="h2" ta="center">
          סידור משמרות
        </Title>
        <Paper withBorder p="lg" radius="md">
          {children}
        </Paper>
      </Stack>
    </Center>
  )
}
