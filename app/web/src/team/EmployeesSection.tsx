import { Alert, Badge, Button, CopyButton, Group, Stack, Table, Text, TextInput, Textarea } from '@mantine/core'
import type { EmployeeCode, TeamMember } from '@schedule-search/shared'
import { useState, type FormEvent } from 'react'
import { ApiRequestError } from '../api/request.ts'
import { useMe } from '../auth/authContext.ts'
import { useDraft } from '../problem/draftContext.ts'
import { apiErrorText } from '../run/runText.ts'
import { teamApi } from './api.ts'
import { codeMessage } from './codeText.ts'

interface Props {
  /** The business's employee accounts (the team's members with role employee) */
  accounts: TeamMember[]
  /** Asks for the team again, after a change */
  onChanged: () => void
}

/**
 * The employees of the problem and their accounts (A22, step 6.6; the user's
 * choice: here, in the team page). Owner and managers alike make an account
 * for any employee of the problem, whatever their role; a manager is made
 * only by the owner's invitation (6.5), never here.
 */
export function EmployeesSection({ accounts, onChanged }: Props) {
  const me = useMe()
  const { draft } = useDraft()
  const [making, setMaking] = useState<number | null>(null)
  const [confirmRemove, setConfirmRemove] = useState<number | null>(null)
  const [shown, setShown] = useState<{ name: string; message: string } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const byEmployee = new Map(accounts.map((account) => [account.employeeId, account]))
  const inProblem = new Set(draft.employees.map((e) => e.id))
  const notInProblem = accounts.filter((a) => a.employeeId === null || !inProblem.has(a.employeeId))

  async function act(action: () => Promise<unknown>) {
    setError(null)
    try {
      await action()
    } catch (failure) {
      setError(failure instanceof ApiRequestError ? apiErrorText(failure) : 'משהו השתבש.')
    }
    setConfirmRemove(null)
    onChanged()
  }

  function show(name: string, username: string, code: EmployeeCode) {
    setShown({ name, message: codeMessage(me.business.code, username, code) })
  }

  const accountCell = (employeeId: number, name: string) => {
    const account = byEmployee.get(employeeId)
    if (!account) {
      if (making === employeeId) {
        return (
          <MakeAccount
            employeeId={employeeId}
            name={name}
            onMade={(username, code) => {
              setMaking(null)
              show(name, username, code)
              onChanged()
            }}
            onCancel={() => setMaking(null)}
          />
        )
      }
      return (
        <Button size="xs" variant="light" aria-label={`צור כניסה ל־${name}`} onClick={() => setMaking(employeeId)}>
          צור כניסה
        </Button>
      )
    }
    return accountActions(account, name)
  }

  // A function, not a component inside a component: that would be a new component every render
  function accountActions(account: TeamMember, name: string) {
    return (
      <Group gap="xs" wrap="nowrap">
        {account.status === 'active' ? (
          <Badge color="green" variant="light">
            פעיל · <bdi>{account.username}</bdi>
          </Badge>
        ) : (
          <Badge color="yellow" variant="light">
            ממתין להפעלה · <bdi>{account.username}</bdi>
          </Badge>
        )}
        <Button
          size="xs"
          variant="subtle"
          aria-label={`קוד חדש ל־${name}`}
          onClick={() =>
            act(async () => show(name, account.username ?? '', await teamApi.resetEmployee(account.personId)))
          }
        >
          {account.status === 'active' ? 'איפוס סיסמה' : 'קוד חדש'}
        </Button>
        {confirmRemove === account.personId ? (
          <>
            <Button size="xs" color="red" onClick={() => act(() => teamApi.remove(account.personId))}>
              כן, להסיר
            </Button>
            <Button size="xs" variant="subtle" onClick={() => setConfirmRemove(null)}>
              ביטול
            </Button>
          </>
        ) : (
          <Button
            size="xs"
            variant="subtle"
            color="red"
            aria-label={`הסר את הכניסה של ${name}`}
            onClick={() => setConfirmRemove(account.personId)}
          >
            הסר
          </Button>
        )}
      </Group>
    )
  }

  return (
    <Stack>
      <Text fw={700}>עובדים</Text>
      <Text size="sm" c="dimmed">
        העובדים של הבעיה, מ"בניית סידור". לכל עובד אפשר ליצור כניסה, בכל תפקיד. העובד נכנס עם קוד העסק (
        <bdi>{me.business.code}</bdi>), שם משתמש וקוד חד־פעמי, ובוחר לעצמו סיסמה.
      </Text>
      {error && (
        <Alert color="red" role="alert">
          {error}
        </Alert>
      )}
      {shown && (
        <Alert color="green" title={`הקוד של ${shown.name}`} withCloseButton onClose={() => setShown(null)}>
          <Stack gap="xs">
            <Text size="sm">שלח את זה לעובד, בוואטסאפ או על דף. הקוד מוצג רק עכשיו, ועובד פעם אחת.</Text>
            <Textarea value={shown.message} readOnly rows={4} aria-label="ההודעה לעובד" />
            <CopyButton value={shown.message}>
              {({ copied, copy }) => (
                <Button variant="default" onClick={copy} w="fit-content">
                  {copied ? 'הועתק ✓' : 'העתק'}
                </Button>
              )}
            </CopyButton>
          </Stack>
        </Alert>
      )}
      {draft.employees.length === 0 && notInProblem.length === 0 ? (
        <Text size="sm">עוד אין עובדים בבעיה. מוסיפים אותם בלשונית "עובדים" של "בניית סידור".</Text>
      ) : (
        <Table.ScrollContainer minWidth={480} type="native">
          <Table aria-label="עובדים">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>מספר</Table.Th>
                <Table.Th>שם</Table.Th>
                <Table.Th>תפקידים</Table.Th>
                <Table.Th>כניסה</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {draft.employees.map((employee) => (
                <Table.Tr key={employee.id}>
                  <Table.Td>{employee.id}</Table.Td>
                  <Table.Td>
                    <bdi>{employee.name}</bdi>
                  </Table.Td>
                  <Table.Td>{employee.roles?.join(', ')}</Table.Td>
                  <Table.Td>{accountCell(employee.id, employee.name)}</Table.Td>
                </Table.Tr>
              ))}
              {notInProblem.map((account) => (
                <Table.Tr key={`account-${account.personId}`}>
                  <Table.Td>{account.employeeId}</Table.Td>
                  <Table.Td>
                    <bdi>{account.displayName}</bdi>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm" c="dimmed">
                      לא בבעיה הנוכחית
                    </Text>
                  </Table.Td>
                  <Table.Td>{accountActions(account, account.displayName)}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
    </Stack>
  )
}

/** The username for one employee: their number to start with, which the business may change */
function MakeAccount({
  employeeId,
  name,
  onMade,
  onCancel,
}: {
  employeeId: number
  name: string
  onMade: (username: string, code: EmployeeCode) => void
  onCancel: () => void
}) {
  const [username, setUsername] = useState(String(employeeId))
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSending(true)
    setError(null)
    try {
      onMade(username.trim(), await teamApi.createEmployee({ username, employeeId }))
    } catch (failure) {
      setError(makeErrorText(failure))
      setSending(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <Group gap="xs" align="flex-start" wrap="nowrap">
        <TextInput
          size="xs"
          label={`שם משתמש ל־${name}`}
          description="לא מספר ת״ז: מספר עובד או שם קצר"
          autoCapitalize="none"
          spellCheck={false}
          value={username}
          onChange={(e) => setUsername(e.currentTarget.value)}
          error={error ?? undefined}
        />
        <Button size="xs" type="submit" loading={sending} mt={22}>
          צור
        </Button>
        <Button size="xs" variant="subtle" onClick={onCancel} mt={22}>
          ביטול
        </Button>
      </Group>
    </form>
  )
}

function makeErrorText(failure: unknown): string {
  if (!(failure instanceof ApiRequestError)) return 'משהו השתבש. נסה שוב.'
  switch (failure.body?.error) {
    case 'invalidField':
      return 'אותיות, ספרות ו־. _ - בלבד, בלי רווח'
    default:
      return apiErrorText(failure)
  }
}
