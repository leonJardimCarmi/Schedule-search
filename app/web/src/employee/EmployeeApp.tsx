import { Alert, AppShell, Badge, Button, Group, Loader, Stack, Tabs, Text, Title } from '@mantine/core'
import type { MyRound } from '@schedule-search/shared'
import { useEffect, useState } from 'react'
import { ApiRequestError } from '../api/request.ts'
import { useAuth, useMe } from '../auth/authContext.ts'
import { apiErrorText } from '../run/runText.ts'
import { myApi } from './api.ts'
import { MyAvailability } from './MyAvailability.tsx'
import { MyShiftsView } from './MyShiftsView.tsx'
import { keepForOffline, offlineShifts } from './offline.ts'
import { formatMoment } from '../result/format.ts'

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
  // (state adjusted while rendering, as React suggests, and not in an effect)
  const [chosen, setChosen] = useState<string | null>(null)
  const waiting = waitingForThem(round)
  if (chosen === null && round.status !== 'loading') setChosen(waiting ? 'availability' : 'shifts')
  const tab = chosen ?? 'shifts'

  // The shifts they saw are kept on the phone, for a time with no connection (7.5)
  useEffect(() => {
    if (shifts.status === 'ready') keepForOffline(me, shifts.value)
  }, [me, shifts])
  // The connection went while the app was open: the shifts this phone kept, if they are theirs
  const kept = shifts.status === 'failed' ? offlineShifts() : null
  const keptHere = kept && kept.me.person.id === me.person.id ? kept : null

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
              {shifts.status === 'failed' && !keptHere && <Alert color="red">{shifts.text}</Alert>}
              {keptHere && (
                <>
                  <Alert color="yellow">
                    {shifts.status === 'failed' && shifts.text} אלה המשמרות שלך כפי שנראו ב־
                    {formatMoment(keptHere.savedAt)}.
                  </Alert>
                  <MyShiftsView mine={keptHere.shifts} />
                </>
              )}
              {shifts.status === 'ready' && <MyShiftsView mine={shifts.value} />}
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
