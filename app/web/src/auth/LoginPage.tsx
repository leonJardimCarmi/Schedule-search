import { Alert, Anchor, Button, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core'
import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { ApiRequestError } from '../api/request.ts'
import { apiErrorText } from '../run/runText.ts'
import { authApi } from './api.ts'
import { useAuth } from './authContext.ts'
import { waitText } from './authText.ts'

/** Signing in, for owners and managers (employees, with a business code: step 6.6) */
export function LoginPage() {
  const { signedIn } = useAuth()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSending(true)
    setError(null)
    try {
      // AuthLayout then goes on to the page that asked
      signedIn(await authApi.login({ email, password }))
    } catch (failure) {
      setError(loginErrorText(failure))
      setSending(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <Stack>
        <Title order={2} size="h3">
          כניסה
        </Title>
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
        <PasswordInput
          label="סיסמה"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.currentTarget.value)}
        />
        <Button type="submit" loading={sending}>
          כניסה
        </Button>
        <Text size="sm">
          עסק חדש?{' '}
          <Anchor component={Link} to="/signup" state={location.state}>
            פתיחת חשבון
          </Anchor>
        </Text>
      </Stack>
    </form>
  )
}

function loginErrorText(failure: unknown): string {
  if (!(failure instanceof ApiRequestError)) return 'משהו השתבש. נסה שוב.'
  switch (failure.body?.error) {
    case 'wrongSignIn':
      return 'המייל או הסיסמה שגויים.'
    case 'tooManyAttempts':
      return `יותר מדי ניסיונות כניסה. נסה שוב ${waitText(failure.body.retryAfterSeconds)}.`
    default:
      return apiErrorText(failure)
  }
}
