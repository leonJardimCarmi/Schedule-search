import { Alert, Anchor, Button, Stack, Text, TextInput, Title } from '@mantine/core'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ApiRequestError } from '../api/request.ts'
import { apiErrorText } from '../run/runText.ts'
import { authApi } from './api.ts'

/**
 * "Forgot my password" for owners and managers (step 6.8). The answer is
 * always the same, whether the email has an account or not, so the page
 * never tells who is registered. Employees ask their manager for a new code.
 */
export function ForgotPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSending(true)
    setError(null)
    try {
      await authApi.forgot({ email })
      setSent(true)
    } catch (failure) {
      setError(failure instanceof ApiRequestError ? apiErrorText(failure) : 'משהו השתבש. נסה שוב.')
    }
    setSending(false)
  }

  return (
    <form onSubmit={submit} noValidate>
      <Stack>
        <Title order={2} size="h3">
          שכחתי סיסמה
        </Title>
        {sent ? (
          <Alert color="green" role="status" title="בדוק את המייל">
            אם יש חשבון עם המייל <bdi>{email.trim()}</bdi>, שלחנו אליו קישור לבחירת סיסמה חדשה. הקישור עובד פעם אחת,
            ובתוקף שעה. כדאי לבדוק גם בספאם.
          </Alert>
        ) : (
          <>
            <Text size="sm" c="dimmed">
              לבעלים ולמנהלים. נשלח קישור למייל, ובו בוחרים סיסמה חדשה. עובד ששכח סיסמה מבקש מהמנהל קוד חדש.
            </Text>
            {error && (
              <Alert color="red" role="alert">
                {error}
              </Alert>
            )}
            <TextInput
              label="מייל"
              type="email"
              autoComplete="username"
              dir="ltr"
              required
              value={email}
              onChange={(e) => setEmail(e.currentTarget.value)}
            />
            <Button type="submit" loading={sending}>
              שלח קישור
            </Button>
          </>
        )}
        <Anchor component={Link} to="/login" size="sm">
          חזרה לכניסה
        </Anchor>
      </Stack>
    </form>
  )
}
