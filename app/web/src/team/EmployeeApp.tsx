import { Alert, AppShell, Badge, Button, Card, Group, Loader, Stack, Text, Title } from '@mantine/core'
import type { MyShifts } from '@schedule-search/shared'
import { useEffect, useState } from 'react'
import { useAuth, useMe } from '../auth/authContext.ts'
import { dayName, formatDayMonth } from '../result/format.ts'
import { apiErrorText } from '../run/runText.ts'
import { ApiRequestError } from '../api/request.ts'
import { teamApi } from './api.ts'

type Loaded = { status: 'loading' } | { status: 'failed'; text: string } | { status: 'ready'; mine: MyShifts }

/**
 * The app of an employee (A22, step 6.6): their own shifts in the schedule
 * the business uses, and nothing of the managers' work. Every address shows
 * it. The full phone app, with availability to send, is stage 7.
 */
export function EmployeeApp() {
  const me = useMe()
  const { signOut } = useAuth()
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' })

  useEffect(() => {
    let current = true
    teamApi.myShifts().then(
      (mine) => current && setLoaded({ status: 'ready', mine }),
      (failure: unknown) =>
        current &&
        setLoaded({
          status: 'failed',
          text: failure instanceof ApiRequestError ? apiErrorText(failure) : 'משהו השתבש.',
        }),
    )
    return () => {
      current = false
    }
  }, [])

  return (
    <AppShell header={{ height: 60 }} padding="md">
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Title order={1} size="h3">
            סידור משמרות
          </Title>
          <Group wrap="nowrap">
            <Text size="sm" aria-label="מחובר">
              <bdi>{me.person.displayName}</bdi> · <bdi>{me.business.name}</bdi>
            </Text>
            <Button variant="subtle" color="gray" onClick={() => void signOut()}>
              יציאה
            </Button>
          </Group>
        </Group>
      </AppShell.Header>
      <AppShell.Main>
        <Stack maw={560}>
          <Title order={2}>המשמרות שלי</Title>
          {loaded.status === 'loading' && <Loader size="sm" aria-label="טוען את המשמרות" />}
          {loaded.status === 'failed' && <Alert color="red">{loaded.text}</Alert>}
          {loaded.status === 'ready' && <ShiftList mine={loaded.mine} />}
        </Stack>
      </AppShell.Main>
    </AppShell>
  )
}

function ShiftList({ mine }: { mine: MyShifts }) {
  if (!mine.schedule) return <Text>עוד אין סידור שבשימוש. כשהמנהל יבחר סידור, המשמרות שלך יופיעו כאן.</Text>
  const { period } = mine.schedule
  return (
    <Stack>
      <Text size="sm" c="dimmed">
        הסידור לתקופה {formatDayMonth(period.start)} – {formatDayMonth(period.end)}
      </Text>
      {!mine.inProblem && (
        <Alert color="yellow">אינך מופיע/ה בסידור הזה. אם זו טעות, כדאי לבדוק עם המנהל את מספר העובד שלך.</Alert>
      )}
      {mine.inProblem && mine.shifts.length === 0 && <Text>אין לך משמרות בסידור הזה.</Text>}
      {mine.shifts.length > 0 && (
        <Stack gap="xs" component="ul" p={0} m={0} style={{ listStyle: 'none' }} aria-label="המשמרות שלי">
          {mine.shifts.map((shift) => (
            <Card key={shift.shift} withBorder padding="sm" component="li">
              <Group justify="space-between" wrap="nowrap">
                <Text fw={700}>
                  {dayName(shift.date)} {formatDayMonth(shift.date)}
                </Text>
                <Text dir="ltr">{shift.time}</Text>
              </Group>
              <Group gap="xs" mt={4}>
                {shift.role && <Badge variant="light">{shift.role}</Badge>}
                {shift.preferred && (
                  <Badge color="green" variant="light">
                    ★ ביקשת אותה
                  </Badge>
                )}
                {shift.double && (
                  <Badge color="orange" variant="light">
                    כפולה
                  </Badge>
                )}
              </Group>
            </Card>
          ))}
        </Stack>
      )}
    </Stack>
  )
}
