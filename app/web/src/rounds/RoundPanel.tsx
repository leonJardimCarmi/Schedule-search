import { Alert, Button, Card, Group, Stack, Table, Text, TextInput, Title } from '@mantine/core'
import type { RoundWithSubmissions } from '@schedule-search/shared'
import { Fragment, useEffect, useState } from 'react'
import { ApiRequestError } from '../api/request.ts'
import { useSyncedDocument } from '../documents/useSyncedDocument.ts'
import { SubmissionView } from '../employee/MyAvailability.tsx'
import { isoDate } from '../problem/draft.ts'
import { useDraft } from '../problem/draftContext.ts'
import { asTemplate } from '../problem/templateStorage.ts'
import type { WeekTemplate } from '../problem/template.ts'
import { dayName, formatDayMonth } from '../result/format.ts'
import { apiErrorText } from '../run/runText.ts'
import { roundsApi } from './api.ts'
import { putIntoProblem, roundShiftsOf, submissionSummary } from './managerRounds.ts'

type Loaded =
  { status: 'loading' } | { status: 'failed'; text: string } | { status: 'ready'; current: RoundWithSubmissions | null }

const errorText = (error: unknown) => (error instanceof ApiRequestError ? apiErrorText(error) : 'משהו השתבש.')
const dayTitle = (date: string) => `${dayName(date)} ${formatDayMonth(date)}`
const periodText = ({ start, end }: { start: string; end: string }) =>
  `${formatDayMonth(start)} – ${formatDayMonth(end)}`

/** When it was sent, in the manager's own clock: "14.12 15:30" */
function sentAt(iso: string): string {
  const at = new Date(iso)
  const hhmm = at.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', hour12: false })
  return `${formatDayMonth(isoDate(at))} ${hhmm}`
}

/** A week from today: a usual time to send, which the manager changes */
const inAWeek = () => isoDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000))

/**
 * Availability sent by the employees (A25, step 7.3), at the top of the
 * availability tab: the manager opens a round for the problem's period, sees
 * who sent what, puts it into the problem after saying yes (the user's
 * choices), and closes the round.
 */
export function RoundPanel() {
  const { draft, change } = useDraft()
  const [stored] = useSyncedDocument<WeekTemplate>('template', asTemplate)
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' })
  const [deadline, setDeadline] = useState(inAWeek)
  const [failure, setFailure] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState<'close' | 'put' | null>(null)
  const [shown, setShown] = useState<number | null>(null)
  const [done, setDone] = useState<string | null>(null)

  const load = () =>
    roundsApi.current().then(
      (current) => setLoaded({ status: 'ready', current }),
      (error: unknown) =>
        error instanceof ApiRequestError && error.body?.error === 'noRound'
          ? setLoaded({ status: 'ready', current: null })
          : setLoaded({ status: 'failed', text: errorText(error) }),
    )
  useEffect(() => {
    void load()
  }, [])

  const act = async (action: () => Promise<unknown>) => {
    setBusy(true)
    setFailure(null)
    try {
      await action()
      await load()
    } catch (error) {
      setFailure(errorText(error))
    } finally {
      setBusy(false)
      setAsking(null)
    }
  }

  if (loaded.status === 'loading') return null
  if (loaded.status === 'failed') return <Alert color="red">{loaded.text}</Alert>

  const current = loaded.current
  const round = current?.round
  const template = stored.status === 'ready' ? stored.value : null
  const shifts = template ? roundShiftsOf(draft, template) : []
  const samePeriod = round && round.period.start === draft.period.start && round.period.end === draft.period.end
  const inProblem = new Set(draft.employees.map((e) => e.id))
  const submissions = current?.submissions ?? []
  const byEmployee = new Map(submissions.map((s) => [s.employeeId, s]))
  const sentInProblem = submissions.filter((s) => inProblem.has(s.employeeId))
  const notInProblem = submissions.filter((s) => !inProblem.has(s.employeeId))
  const notSent = draft.employees.filter((e) => !byEmployee.has(e.id))
  const names = (ids: number[]) => ids.map((id) => draft.employees.find((e) => e.id === id)?.name ?? id).join(', ')

  const put = () => {
    if (!round) return
    const { draft: after, put: ids } = putIntoProblem(draft, round, submissions)
    change(() => after)
    setAsking(null)
    setDone(`הוכנסו ההגשות של ${ids.length === 1 ? 'עובד אחד' : `${ids.length} עובדים`}. אפשר עדיין לשנות ביד בטבלה.`)
  }

  return (
    <Card withBorder>
      <Stack>
        <Title order={3} size="h4">
          הגשת זמינות מהעובדים
        </Title>

        {round && (
          <Group justify="space-between" align="flex-start">
            <Text>
              {round.open
                ? `ההגשה לתקופה ${periodText(round.period)} פתוחה, עד ${dayTitle(round.deadline)} (כולל).`
                : `ההגשה לתקופה ${periodText(round.period)} נסגרה.`}{' '}
              הגישו {sentInProblem.length} מתוך {draft.employees.length}.
            </Text>
            {round.open &&
              (asking === 'close' ? (
                <Group gap="xs">
                  <Text size="sm">לסגור? העובדים לא יוכלו לשלוח יותר.</Text>
                  <Button color="red" loading={busy} onClick={() => void act(roundsApi.close)}>
                    כן, לסגור
                  </Button>
                  <Button variant="default" onClick={() => setAsking(null)}>
                    ביטול
                  </Button>
                </Group>
              ) : (
                <Button variant="default" onClick={() => setAsking('close')}>
                  סגור את ההגשה
                </Button>
              ))}
          </Group>
        )}

        {round && !samePeriod && (
          <Alert color="yellow">
            ההגשה היא לתקופה {periodText(round.period)}, והבעיה לתקופה {periodText(draft.period)}. אפשר להכניס הגשות רק
            לבעיה של אותה תקופה.
          </Alert>
        )}

        {round && (
          <Table aria-label="מי הגיש">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>מספר</Table.Th>
                <Table.Th>שם</Table.Th>
                <Table.Th>הגיש</Table.Th>
                <Table.Th>מה</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {draft.employees.map((employee) => {
                const submission = byEmployee.get(employee.id)
                return (
                  <Fragment key={employee.id}>
                    <Table.Tr>
                      <Table.Td>{employee.id}</Table.Td>
                      <Table.Td>
                        <bdi>{employee.name}</bdi>
                      </Table.Td>
                      <Table.Td>{submission ? sentAt(submission.submittedAt) : 'לא הגיש/ה'}</Table.Td>
                      <Table.Td>
                        {submission && submissionSummary(submission)}
                        {submission?.note && ' · יש הערה'}
                      </Table.Td>
                      <Table.Td>
                        {submission && (
                          <Button
                            variant="subtle"
                            size="xs"
                            aria-expanded={shown === employee.id}
                            onClick={() => setShown(shown === employee.id ? null : employee.id)}
                          >
                            {/* One span: the button's label is a flex box, which drops a space at an item's edge */}
                            <span>
                              {shown === employee.id ? 'הסתר' : 'הצג'} את ההגשה של <bdi>{employee.name}</bdi>
                            </span>
                          </Button>
                        )}
                      </Table.Td>
                    </Table.Tr>
                    {submission && shown === employee.id && (
                      <Table.Tr>
                        <Table.Td colSpan={5}>
                          <SubmissionView round={round} submission={submission} />
                        </Table.Td>
                      </Table.Tr>
                    )}
                  </Fragment>
                )
              })}
            </Table.Tbody>
          </Table>
        )}

        {notInProblem.length > 0 && (
          <Text size="sm" c="dimmed">
            הגישו גם עובדים שאינם בבעיה (מספר {notInProblem.map((s) => s.employeeId).join(', ')}). ההגשות שלהם לא
            ייכנסו.
          </Text>
        )}

        {round && samePeriod && sentInProblem.length > 0 && (
          <Stack gap="xs">
            {asking === 'put' ? (
              <Alert color="blue" title="להכניס את ההגשות לבעיה?">
                <Stack gap="xs">
                  <Text size="sm">
                    הזמינות בתקופה של {names(sentInProblem.map((s) => s.employeeId))} תוחלף במה שהגישו.
                    {notSent.length > 0 && ` מי שלא הגיש (${names(notSent.map((e) => e.id))}) נשאר כמו שהוא.`}
                    {round.open && ' ההגשה עדיין פתוחה: מה שיישלח אחר כך ייכנס רק אם תכניס שוב.'}
                  </Text>
                  <Group>
                    <Button onClick={put}>כן, להכניס</Button>
                    <Button variant="default" onClick={() => setAsking(null)}>
                      ביטול
                    </Button>
                  </Group>
                </Stack>
              </Alert>
            ) : (
              <Group>
                <Button
                  onClick={() => {
                    setDone(null)
                    setAsking('put')
                  }}
                >
                  הכנס את ההגשות לבעיה
                </Button>
              </Group>
            )}
            {done && (
              <Alert color="green" role="status">
                {done}
              </Alert>
            )}
          </Stack>
        )}

        {!round?.open && (
          <Stack gap="xs">
            <Text>
              {round ? 'הגשה חדשה' : 'פתיחת הגשה'} לתקופה של הבעיה, {periodText(draft.period)}:{' '}
              {shifts.length === 1 ? 'משמרת אחת' : `${shifts.length} משמרות`}. העובדים יסמנו בטלפון את המשמרות שהם
              יכולים, עם השמות מהשבוע הרגיל.
            </Text>
            <Group align="flex-end">
              <TextInput
                type="date"
                label="תאריך אחרון להגשה (כולל)"
                value={deadline}
                onChange={(e) => setDeadline(e.currentTarget.value)}
                w={190}
              />
              <Button
                loading={busy}
                disabled={!template || shifts.length === 0 || !deadline}
                onClick={() => void act(() => roundsApi.open({ period: draft.period, deadline, shifts }))}
              >
                פתח הגשה
              </Button>
            </Group>
            {template && shifts.length === 0 && (
              <Text size="sm" c="dimmed">
                קודם צריך משמרות לתקופה (בלשונית "משמרות").
              </Text>
            )}
          </Stack>
        )}

        {failure && <Alert color="red">{failure}</Alert>}
      </Stack>
    </Card>
  )
}
