import { Alert, Anchor, Button, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core'
import type { ActivateRequest } from '@schedule-search/shared'
import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { ApiRequestError } from '../api/request.ts'
import { apiErrorText } from '../run/runText.ts'
import { authApi } from './api.ts'
import { useAuth } from './authContext.ts'
import { MIN_PASSWORD_LENGTH, passwordProblemText, waitText } from './authText.ts'
import { rememberBusinessCode, rememberedBusinessCode } from './businessCode.ts'
import type { ActivateWith } from './LoginPage.tsx'

type Field = keyof ActivateRequest

/**
 * An employee's first sign-in (A22, step 6.6), and after a reset: the code
 * the manager gave, then a password and a name of their own. Nobody else
 * ever chooses or sees the password.
 */
export function ActivatePage() {
  const { signedIn } = useAuth()
  // From the sign-in page, when the code was typed there (filled in for the employee)
  const from = useLocation().state as Partial<ActivateWith> | null
  const [form, setForm] = useState<ActivateRequest>(() => ({
    businessCode: from?.businessCode ?? rememberedBusinessCode(),
    username: from?.username ?? '',
    code: from?.code ?? '',
    displayName: '',
    password: '',
  }))
  const [error, setError] = useState<{ field: Field | null; text: string } | null>(null)
  const [sending, setSending] = useState(false)

  const set = (field: Field) => (event: { currentTarget: { value: string } }) => {
    const value = event.currentTarget.value
    setForm((current) => ({ ...current, [field]: value }))
  }
  const errorOf = (field: Field) => (error?.field === field ? error.text : undefined)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSending(true)
    setError(null)
    try {
      const me = await authApi.activate(form)
      rememberBusinessCode(form.businessCode)
      signedIn(me)
    } catch (failure) {
      setError(activateErrorText(failure))
      setSending(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <Stack>
        <Title order={2} size="h3">
          כניסה עם קוד
        </Title>
        <Text size="sm" c="dimmed">
          את קוד העסק, שם המשתמש והקוד (6 ספרות) נותן המנהל. כאן בוחרים סיסמה, ורק את/ה תדע/י אותה.
        </Text>
        {error?.field === null && (
          <Alert color="red" role="alert">
            {error.text}
          </Alert>
        )}
        <TextInput
          label="קוד העסק"
          dir="ltr"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={form.businessCode}
          onChange={set('businessCode')}
        />
        <TextInput
          label="שם משתמש"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={form.username}
          onChange={set('username')}
        />
        <TextInput
          label="הקוד מהמנהל"
          inputMode="numeric"
          autoComplete="one-time-code"
          dir="ltr"
          required
          value={form.code}
          onChange={set('code')}
        />
        <TextInput
          label="השם שלך"
          description="כך יופיע השם שלך באפליקציה"
          autoComplete="name"
          required
          value={form.displayName}
          onChange={set('displayName')}
          error={errorOf('displayName')}
        />
        <PasswordInput
          label="סיסמה חדשה"
          description={`${MIN_PASSWORD_LENGTH} תווים לפחות`}
          autoComplete="new-password"
          required
          value={form.password}
          onChange={set('password')}
          error={errorOf('password')}
        />
        <Button type="submit" loading={sending}>
          כניסה
        </Button>
        <Text size="sm">
          כבר יש סיסמה?{' '}
          <Anchor component={Link} to="/login">
            לכניסה רגילה
          </Anchor>
        </Text>
      </Stack>
    </form>
  )
}

function activateErrorText(failure: unknown): { field: Field | null; text: string } {
  if (!(failure instanceof ApiRequestError)) return { field: null, text: 'משהו השתבש. נסה שוב.' }
  const body = failure.body
  switch (body?.error) {
    case 'wrongSignIn':
      return {
        field: null,
        text: 'קוד העסק, שם המשתמש או הקוד שגויים, או שהקוד כבר לא בתוקף. אפשר לבקש מהמנהל קוד חדש.',
      }
    case 'weakPassword':
      return { field: 'password', text: passwordProblemText(body.passwordProblem, 'username') }
    case 'invalidField':
      return { field: 'displayName', text: 'צריך שם' }
    case 'tooManyAttempts':
      return { field: null, text: `יותר מדי ניסיונות. נסה שוב ${waitText(body.retryAfterSeconds)}.` }
    default:
      return { field: null, text: apiErrorText(failure) }
  }
}
