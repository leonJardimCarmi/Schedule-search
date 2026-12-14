import { Alert, AppShell, Button, Group, Stack, Text, Title } from '@mantine/core'
import { formatMoment } from '../result/format.ts'
import type { OfflineShifts } from './offline.ts'
import { MyShiftsView } from './MyShiftsView.tsx'

/**
 * No connection to the server, on a phone that kept an employee's shifts
 * (A25, step 7.5): the shifts they saw last, said to be from then, and "try
 * again". Nothing here asks the server.
 */
export function OfflineShiftsPage({ kept, onRetry }: { kept: OfflineShifts; onRetry: () => void }) {
  return (
    <AppShell header={{ height: 60 }} padding="md">
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Title order={1} size="h3">
            סידור משמרות
          </Title>
          <Text size="sm">
            <bdi>{kept.me.person.displayName}</bdi> · <bdi>{kept.me.business.name}</bdi>
          </Text>
        </Group>
      </AppShell.Header>
      <AppShell.Main>
        <Stack maw={560}>
          <Alert color="yellow" title="אין חיבור לשרת">
            <Stack gap="xs" align="flex-start">
              <Text size="sm">אלה המשמרות שלך כפי שנראו ב־{formatMoment(kept.savedAt)}. ייתכן שהשתנו מאז.</Text>
              <Button size="xs" variant="default" onClick={onRetry}>
                נסה שוב
              </Button>
            </Stack>
          </Alert>
          <Title order={2}>המשמרות שלי</Title>
          <MyShiftsView mine={kept.shifts} />
        </Stack>
      </AppShell.Main>
    </AppShell>
  )
}
