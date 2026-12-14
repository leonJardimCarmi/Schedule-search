import { Alert, Anchor, Button, Loader, PasswordInput, Stack, Text, Title } from '@mantine/core'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { ApiRequestError } from '../api/request.ts'
import { apiErrorText } from '../run/runText.ts'
import { authApi } from './api.ts'
import { AuthFrame } from './AuthFrame.tsx'
import { MIN_PASSWORD_LENGTH, passwordProblemText } from './authText.ts'

type Loaded =
  | { status: 'loading' }
  | { status: 'invalid' }
  | { status: 'failed' }
  | { status: 'ready'; email: string }
  | { status: 'done' }

/**
 * The page of the link from the email (step 6.8): a new password. Open
 * whether someone is signed in or not, as the link may be opened anywhere.
 * After it, every sign-in of the person has ended, and they sign in anew.
 */
export function ResetPage() {
  const { token = '' } = useParams()
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' })
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    let current = true
    authApi.resetInfo(token).then(
      ({ email }) => current && setLoaded({ status: 'ready', email }),
      (failure: unknown) => {
        if (!current) return
        const known = failure instanceof ApiRequestError && failure.status >= 400 && failure.status < 500
        setLoaded({ status: known ? 'invalid' : 'failed' })
      },
    )
    return () => {
      current = false
    }
  }, [token])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSending(true)
    setError(null)
    try {
      await authApi.reset({ token, password })
      setLoaded({ status: 'done' })
    } catch (failure) {
      if (failure instanceof ApiRequestError && failure.body?.error === 'weakPassword') {
        setError(passwordProblemText(failure.body.passwordProblem))
      } else if (failure instanceof ApiRequestError && failure.body?.error === 'noReset') {
        setLoaded({ status: 'invalid' })
      } else {
        setError(failure instanceof ApiRequestError ? apiErrorText(failure) : 'משהו השתבש. נסה שוב.')
      }
    }
    setSending(false)
  }

  return (
    <AuthFrame>
      <Stack>
        <Title order={2} size="h3">
          סיסמה חדשה
        </Title>
        {loaded.status === 'loading' && <Loader aria-label="בודק את הקישור" />}
        {loaded.status === 'invalid' && (
          <Text>
            הקישור לא תקף: כבר השתמשו בו, עברה שעה, או שנשלח קישור חדש יותר.{' '}
            <Anchor component={Link} to="/forgot">
              לבקש קישור חדש
            </Anchor>
          </Text>
        )}
        {loaded.status === 'failed' && <Text>אין חיבור לשרת. נסה שוב בעוד רגע.</Text>}
        {loaded.status === 'done' && (
          <Alert color="green" role="status" title="הסיסמה הוחלפה">
            <Stack gap="xs">
              <Text size="sm">מטעמי אבטחה יצאת מכל המכשירים. נכנסים עכשיו עם הסיסמה החדשה.</Text>
              <Anchor component={Link} to="/login">
                לכניסה
              </Anchor>
            </Stack>
          </Alert>
        )}
        {loaded.status === 'ready' && (
          <form onSubmit={submit} noValidate>
            <Stack>
              <Text size="sm">
                סיסמה חדשה לחשבון <bdi>{loaded.email}</bdi>.
              </Text>
              <PasswordInput
                label="סיסמה חדשה"
                description={`${MIN_PASSWORD_LENGTH} תווים לפחות`}
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.currentTarget.value)}
                error={error ?? undefined}
              />
              <Button type="submit" loading={sending}>
                שמור סיסמה
              </Button>
            </Stack>
          </form>
        )}
      </Stack>
    </AuthFrame>
  )
}
