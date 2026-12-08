import { Alert, Anchor, Button, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core'
import type { RegisterRequest } from '@schedule-search/shared'
import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { ApiRequestError } from '../api/request.ts'
import { apiErrorText } from '../run/runText.ts'
import { authApi } from './api.ts'
import { useAuth } from './authContext.ts'
import { FIELD_TEXT, MIN_PASSWORD_LENGTH, passwordProblemText, waitText } from './authText.ts'

type Field = keyof RegisterRequest
const EMPTY: RegisterRequest = { businessName: '', businessCode: '', displayName: '', email: '', password: '' }

/**
 * A new business, and its owner (A22): whoever signs up first opens the
 * business and is its owner. Managers and employees join later by invitation.
 */
export function SignUpPage() {
  const { signedIn } = useAuth()
  const location = useLocation()
  const [form, setForm] = useState(EMPTY)
  const [fieldError, setFieldError] = useState<{ field: Field; text: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  const set = (field: Field) => (event: { currentTarget: { value: string } }) => {
    const value = event.currentTarget.value
    setForm((current) => ({ ...current, [field]: value }))
    if (fieldError?.field === field) setFieldError(null)
  }
  const errorOf = (field: Field) => (fieldError?.field === field ? fieldError.text : undefined)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSending(true)
    setError(null)
    setFieldError(null)
    try {
      signedIn(await authApi.register(form))
    } catch (failure) {
      const known = failure instanceof ApiRequestError ? fieldOf(failure) : null
      if (known) setFieldError(known)
      else setError(signUpErrorText(failure))
      setSending(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <Stack>
        <Title order={2} size="h3">
          פתיחת חשבון לעסק
        </Title>
        <Text size="sm" c="dimmed">
          מי שפותח את החשבון הוא הבעלים של העסק. מנהלים ועובדים יצטרפו אחר כך בהזמנה.
        </Text>
        {error && (
          <Alert color="red" role="alert">
            {error}
          </Alert>
        )}
        <TextInput
          label="שם העסק"
          required
          value={form.businessName}
          onChange={set('businessName')}
          error={errorOf('businessName')}
        />
        <TextInput
          label="קוד העסק"
          description="העובדים יקלידו אותו בכניסה. אותיות באנגלית קטנות, ספרות ומקף, למשל cafe-tlv"
          dir="ltr"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={form.businessCode}
          onChange={set('businessCode')}
          error={errorOf('businessCode')}
        />
        <TextInput
          label="השם שלך"
          autoComplete="name"
          required
          value={form.displayName}
          onChange={set('displayName')}
          error={errorOf('displayName')}
        />
        <TextInput
          label="מייל"
          type="email"
          autoComplete="username"
          dir="ltr"
          required
          value={form.email}
          onChange={set('email')}
          error={errorOf('email')}
        />
        <PasswordInput
          label="סיסמה"
          description={`${MIN_PASSWORD_LENGTH} תווים לפחות. משפט קצר שקל לזכור הוא סיסמה טובה`}
          autoComplete="new-password"
          required
          value={form.password}
          onChange={set('password')}
          error={errorOf('password')}
        />
        <Button type="submit" loading={sending}>
          פתיחת חשבון
        </Button>
        <Text size="sm">
          כבר יש חשבון?{' '}
          <Anchor component={Link} to="/login" state={location.state}>
            כניסה
          </Anchor>
        </Text>
      </Stack>
    </form>
  )
}

/** An answer that belongs next to one field */
function fieldOf({ body }: ApiRequestError): { field: Field; text: string } | null {
  switch (body?.error) {
    case 'invalidField':
      return body.field && body.field in FIELD_TEXT
        ? { field: body.field as Field, text: FIELD_TEXT[body.field as Field] }
        : null
    case 'weakPassword':
      return { field: 'password', text: passwordProblemText(body.passwordProblem) }
    case 'emailTaken':
      return { field: 'email', text: 'כבר יש חשבון עם המייל הזה. אפשר להיכנס איתו' }
    case 'businessCodeTaken':
      return { field: 'businessCode', text: 'לעסק אחר כבר יש את הקוד הזה. בחר קוד אחר' }
    default:
      return null
  }
}

function signUpErrorText(failure: unknown): string {
  if (!(failure instanceof ApiRequestError)) return 'משהו השתבש. נסה שוב.'
  if (failure.body?.error === 'tooManyAttempts') {
    return `נפתחו יותר מדי חשבונות מהמחשב הזה. נסה שוב ${waitText(failure.body.retryAfterSeconds)}.`
  }
  return apiErrorText(failure)
}
