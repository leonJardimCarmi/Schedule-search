import { Alert, Button, Card, CopyButton, Group, Loader, Stack, Table, Text, TextInput, Title } from '@mantine/core'
import type { InviteCreated, Team, TeamMember } from '@schedule-search/shared'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ApiRequestError } from '../api/request.ts'
import { useMe } from '../auth/authContext.ts'
import { apiErrorText } from '../run/runText.ts'
import { teamApi } from './api.ts'
import { EmployeesSection } from './EmployeesSection.tsx'
import { ROLE_NAMES } from './roleText.ts'

type Loaded = { status: 'loading' } | { status: 'failed'; text: string } | { status: 'ready'; team: Team }

const dateText = (iso: string) => new Date(iso).toLocaleDateString('he-IL')

/**
 * The people of the business (A22, step 6.5). Everyone who manages sees who
 * else does (the user's choice); only the owner invites, cancels and removes.
 */
export function TeamPage() {
  const me = useMe()
  const isOwner = me.role === 'owner'
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' })
  const [error, setError] = useState<string | null>(null)
  const [confirmRemove, setConfirmRemove] = useState<number | null>(null)

  const load = useCallback(() => {
    teamApi.team().then(
      (team) => setLoaded({ status: 'ready', team }),
      (failure: unknown) =>
        setLoaded({
          status: 'failed',
          text: failure instanceof ApiRequestError ? apiErrorText(failure) : 'משהו השתבש.',
        }),
    )
  }, [])
  useEffect(load, [load])

  async function act(action: () => Promise<unknown>) {
    setError(null)
    try {
      await action()
    } catch (failure) {
      setError(failure instanceof ApiRequestError ? apiErrorText(failure) : 'משהו השתבש.')
    }
    setConfirmRemove(null)
    load()
  }

  return (
    <Stack maw={800}>
      <Title order={2}>צוות</Title>
      <Text fw={700}>בעלים ומנהלים</Text>
      {isOwner ? (
        <InviteManager onInvited={load} />
      ) : (
        <Text size="sm" c="dimmed">
          רק הבעלים של העסק מזמין מנהלים ומסיר אותם.
        </Text>
      )}
      {error && (
        <Alert color="red" role="alert">
          {error}
        </Alert>
      )}
      {loaded.status === 'loading' && <Loader size="sm" aria-label="טוען את הצוות" />}
      {loaded.status === 'failed' && <Alert color="red">{loaded.text}</Alert>}
      {loaded.status === 'ready' && (
        <>
          <Table.ScrollContainer minWidth={420} type="native">
            <Table aria-label="מי בעסק">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>שם</Table.Th>
                  <Table.Th>מייל</Table.Th>
                  <Table.Th>תפקיד</Table.Th>
                  {isOwner && <Table.Th />}
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {loaded.team.members
                  .filter((member) => member.role !== 'employee')
                  .map((member) => (
                    <MemberRow
                      key={member.personId}
                      member={member}
                      isMe={member.personId === me.person.id}
                      actions={isOwner}
                      canRemove={isOwner && member.role !== 'owner'}
                      confirming={confirmRemove === member.personId}
                      onAsk={() => setConfirmRemove(member.personId)}
                      onCancel={() => setConfirmRemove(null)}
                      onRemove={() => act(() => teamApi.remove(member.personId))}
                    />
                  ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>

          {loaded.team.invites.length > 0 && (
            <Stack gap="xs">
              <Text fw={700}>הזמנות שעוד לא נוצלו</Text>
              <Table.ScrollContainer minWidth={420} type="native">
                <Table aria-label="הזמנות">
                  <Table.Tbody>
                    {loaded.team.invites.map((invite) => (
                      <Table.Tr key={invite.id}>
                        <Table.Td>
                          <bdi>{invite.email}</bdi>
                        </Table.Td>
                        <Table.Td>{ROLE_NAMES[invite.role]}</Table.Td>
                        <Table.Td>בתוקף עד {dateText(invite.expiresAt)}</Table.Td>
                        {isOwner && (
                          <Table.Td>
                            <Button
                              size="xs"
                              variant="subtle"
                              color="red"
                              aria-label={`בטל את ההזמנה של ${invite.email}`}
                              onClick={() => act(() => teamApi.cancelInvite(invite.id))}
                            >
                              בטל
                            </Button>
                          </Table.Td>
                        )}
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>
            </Stack>
          )}

          <EmployeesSection accounts={loaded.team.members.filter((m) => m.role === 'employee')} onChanged={load} />
        </>
      )}
    </Stack>
  )
}

interface MemberRowProps {
  member: TeamMember
  isMe: boolean
  /** Whether the table has the column of actions (the owner's) */
  actions: boolean
  canRemove: boolean
  confirming: boolean
  onAsk: () => void
  onCancel: () => void
  onRemove: () => void
}

function MemberRow({ member, isMe, actions, canRemove, confirming, onAsk, onCancel, onRemove }: MemberRowProps) {
  return (
    <Table.Tr>
      <Table.Td>
        <bdi>{member.displayName}</bdi>
        {isMe && ' (את/ה)'}
      </Table.Td>
      <Table.Td>{member.email && <bdi>{member.email}</bdi>}</Table.Td>
      <Table.Td>{ROLE_NAMES[member.role]}</Table.Td>
      {canRemove ? (
        <Table.Td>
          {confirming ? (
            <Group gap="xs" wrap="nowrap">
              <Text size="sm">להסיר?</Text>
              <Button size="xs" color="red" onClick={onRemove}>
                כן, להסיר
              </Button>
              <Button size="xs" variant="subtle" onClick={onCancel}>
                ביטול
              </Button>
            </Group>
          ) : (
            <Button size="xs" variant="subtle" color="red" aria-label={`הסר את ${member.displayName}`} onClick={onAsk}>
              הסר
            </Button>
          )}
        </Table.Td>
      ) : (
        actions && <Table.Td />
      )}
    </Table.Tr>
  )
}

/** The owner invites a manager by email, and gets a link to send (shown once) */
function InviteManager({ onInvited }: { onInvited: () => void }) {
  const [email, setEmail] = useState('')
  const [created, setCreated] = useState<InviteCreated | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSending(true)
    setError(null)
    setCreated(null)
    try {
      setCreated(await teamApi.invite(email))
      setEmail('')
      onInvited()
    } catch (failure) {
      setError(inviteErrorText(failure))
    }
    setSending(false)
  }

  const link = created && `${window.location.origin}${created.path}`
  return (
    <Card withBorder>
      <form onSubmit={submit} noValidate>
        <Stack>
          <Text fw={700}>הזמנת מנהל</Text>
          <Group align="flex-start">
            <TextInput
              label="המייל של המנהל"
              type="email"
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.currentTarget.value)}
              error={error ?? undefined}
              style={{ flexGrow: 1 }}
            />
            <Button type="submit" loading={sending} mt={25}>
              הזמן
            </Button>
          </Group>
          {link && created && (
            <Alert color="green" title="הקישור מוכן">
              <Stack gap="xs">
                <Text size="sm">
                  שלח את הקישור ל־<bdi>{created.invite.email}</bdi>, בוואטסאפ או במייל. הוא מוצג רק עכשיו, עובד פעם אחת,
                  ובתוקף 7 ימים.
                </Text>
                <Group wrap="nowrap">
                  <TextInput value={link} readOnly dir="ltr" aria-label="קישור ההזמנה" style={{ flexGrow: 1 }} />
                  <CopyButton value={link}>
                    {({ copied, copy }) => (
                      <Button variant="default" onClick={copy}>
                        {copied ? 'הועתק ✓' : 'העתק'}
                      </Button>
                    )}
                  </CopyButton>
                </Group>
              </Stack>
            </Alert>
          )}
        </Stack>
      </form>
    </Card>
  )
}

function inviteErrorText(failure: unknown): string {
  if (!(failure instanceof ApiRequestError)) return 'משהו השתבש. נסה שוב.'
  switch (failure.body?.error) {
    case 'invalidField':
      return 'זו לא כתובת מייל'
    case 'alreadyMember':
      return 'מי שיש לו את המייל הזה כבר בעסק'
    default:
      return apiErrorText(failure)
  }
}
