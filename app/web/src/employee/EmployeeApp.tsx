import { Alert, AppShell, Badge, Button, Card, Group, Loader, Stack, Tabs, Text, Title } from '@mantine/core'
import type { MyRound, MyShifts } from '@schedule-search/shared'
import { useEffect, useState } from 'react'
import { ApiRequestError } from '../api/request.ts'
import { useAuth, useMe } from '../auth/authContext.ts'
import { dayName, formatDayMonth } from '../result/format.ts'
import { apiErrorText } from '../run/runText.ts'
import { myApi } from './api.ts'
import { MyAvailability } from './MyAvailability.tsx'

export type Loaded<T> = { status: 'loading' } | { status: 'failed'; text: string } | { status: 'ready'; value: T }

/** One request of the employee's, as what the page shows while it is on its way */
function useLoaded<T>(load: () => Promise<T>): [Loaded<T>, (value: T) => void] {
  const [loaded, setLoaded] = useState<Loaded<T>>({ status: 'loading' })
  useEffect(() => {
    let current = true
    load().then(
      (value) => current && setLoaded({ status: 'ready', value }),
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
  }, [load])
  return [loaded, (value) => setLoaded({ status: 'ready', value })]
}

/** A round they still have to send to opens on its own tab */
function waitingForThem(round: Loaded<MyRound>): boolean {
  return round.status === 'ready' && round.value.round?.open === true && round.value.mine === null
}

/**
 * The app of an employee (A22, A25): their own shifts in the schedule the
 * business uses, and their availability for the open round, and nothing of
 * the managers' work. Every address shows it. Built for a phone first.
 */
export function EmployeeApp() {
  const me = useMe()
  const { signOut } = useAuth()
  const [shifts] = useLoaded(myApi.shifts)
  const [round, setRound] = useLoaded(myApi.round)
  // The tab that needs them, chosen once when the round has loaded: sending
  // must not move them to another tab
  const [chosen, setChosen] = useState<string | null>(null)
  const roundLoaded = round.status !== 'loading'
  const waiting = waitingForThem(round)
  useEffect(() => {
    if (roundLoaded) setChosen((tab) => tab ?? (waiting ? 'availability' : 'shifts'))
  }, [roundLoaded, waiting])
  const tab = chosen ?? 'shifts'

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
        <Tabs value={tab} onChange={setChosen} maw={560}>
          <Tabs.List grow mb="md">
            <Tabs.Tab value="shifts">המשמרות שלי</Tabs.Tab>
            <Tabs.Tab
              value="availability"
              rightSection={
                waiting && (
                  <Badge size="xs" color="orange" aria-label="מחכה לך">
                    !
                  </Badge>
                )
              }
            >
              הזמינות שלי
            </Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="shifts">
            <Stack>
              <Title order={2}>המשמרות שלי</Title>
              {shifts.status === 'loading' && <Loader size="sm" aria-label="טוען את המשמרות" />}
              {shifts.status === 'failed' && <Alert color="red">{shifts.text}</Alert>}
              {shifts.status === 'ready' && <ShiftList mine={shifts.value} />}
            </Stack>
          </Tabs.Panel>
          <Tabs.Panel value="availability">
            <Stack>
              <Title order={2}>הזמינות שלי</Title>
              {round.status === 'loading' && <Loader size="sm" aria-label="טוען את ההגשה" />}
              {round.status === 'failed' && <Alert color="red">{round.text}</Alert>}
              {round.status === 'ready' && (
                <MyAvailability myRound={round.value} onSent={(mine) => setRound({ ...round.value, mine })} />
              )}
            </Stack>
          </Tabs.Panel>
        </Tabs>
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
