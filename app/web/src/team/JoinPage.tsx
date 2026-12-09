import { Alert, Anchor, Button, Loader, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core'
import type { InviteInfo } from '@schedule-search/shared'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ApiRequestError } from '../api/request.ts'
import { AuthFrame } from '../auth/AuthFrame.tsx'
import { useAuth } from '../auth/authContext.ts'
import { MIN_PASSWORD_LENGTH, passwordProblemText, waitText } from '../auth/authText.ts'
import { apiErrorText } from '../run/runText.ts'
import { teamApi } from './api.ts'
import { ROLE_NAMES } from './roleText.ts'

type Loaded =
  { status: 'loading' } | { status: 'invalid' } | { status: 'failed' } | { status: 'ready'; info: InviteInfo }

/**
 * The page an invitation's link opens (A22, step 6.5). Open to anyone with
 * the link, signed in or not: a manager of one business can be invited to
 * another. A new account chooses its name and password here; an email that
 * has an account joins with its own password.
 */
export function JoinPage() {
  const { token = '' } = useParams()
  const { signedIn } = useAuth()
  const navigate = useNavigate()
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' })
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<{ field: 'displayName' | 'password' | null; text: string } | null>(null)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    let current = true
    teamApi.inviteInfo(token).then(
      (info) => current && setLoaded({ status: 'ready', info }),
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

  if (loaded.status === 'loading') {
    return (
      <AuthFrame>
        <Loader aria-label="טוען את ההזמנה" />
      </AuthFrame>
    )
  }
  if (loaded.status !== 'ready') {
    return (
      <AuthFrame>
        <Stack>
          <Title order={2} size="h3">
            ההזמנה לא תקפה
          </Title>
          <Text>
            {loaded.status === 'invalid'
              ? 'כבר השתמשו בה, עברו 7 ימים, או שהיא בוטלה. אפשר לבקש מהבעלים של העסק קישור חדש.'
              : 'אין חיבור לשרת. נסה שוב בעוד רגע.'}
          </Text>
          <Anchor component={Link} to="/login">
            לכניסה
          </Anchor>
        </Stack>
      </AuthFrame>
    )
  }

  const { info } = loaded
  async function submit(event: FormEvent) {
    event.preventDefault()
    setSending(true)
    setError(null)
    try {
      const me = await teamApi.accept(token, info.hasAccount ? { password } : { displayName, password })
      signedIn(me)
      navigate('/', { replace: true })
    } catch (failure) {
      setError(acceptErrorText(failure))
      setSending(false)
    }
  }

  return (
    <AuthFrame>
      <form onSubmit={submit} noValidate>
        <Stack>
          <Title order={2} size="h3">
            הצטרפות ל<bdi>{info.businessName}</bdi>
          </Title>
          <Text size="sm">
            הוזמנת להיות {ROLE_NAMES[info.role]} ב<bdi>{info.businessName}</bdi>, עם המייל <bdi>{info.email}</bdi>.
          </Text>
          {info.hasAccount && (
            <Text size="sm" c="dimmed">
              כבר יש לך חשבון עם המייל הזה. מקלידים את הסיסמה שלו, ומצטרפים עם אותו חשבון.
            </Text>
          )}
          {error?.field === null && (
            <Alert color="red" role="alert">
              {error.text}
            </Alert>
          )}
          {!info.hasAccount && (
            <TextInput
              label="השם שלך"
              autoComplete="name"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.currentTarget.value)}
              error={error?.field === 'displayName' ? error.text : undefined}
            />
          )}
          <PasswordInput
            label={info.hasAccount ? 'הסיסמה שלך' : 'סיסמה'}
            description={info.hasAccount ? undefined : `${MIN_PASSWORD_LENGTH} תווים לפחות. רק אתה תדע אותה`}
            autoComplete={info.hasAccount ? 'current-password' : 'new-password'}
            required
            value={password}
            onChange={(e) => setPassword(e.currentTarget.value)}
            error={error?.field === 'password' ? error.text : undefined}
          />
          <Button type="submit" loading={sending}>
            הצטרפות
          </Button>
        </Stack>
      </form>
    </AuthFrame>
  )
}

function acceptErrorText(failure: unknown): { field: 'displayName' | 'password' | null; text: string } {
  if (!(failure instanceof ApiRequestError)) return { field: null, text: 'משהו השתבש. נסה שוב.' }
  const body = failure.body
  switch (body?.error) {
    case 'weakPassword':
      return { field: 'password', text: passwordProblemText(body.passwordProblem) }
    case 'invalidField':
      return { field: 'displayName', text: 'צריך שם' }
    case 'wrongSignIn':
      return { field: 'password', text: 'הסיסמה שגויה' }
    case 'tooManyAttempts':
      return { field: null, text: `יותר מדי ניסיונות. נסה שוב ${waitText(body.retryAfterSeconds)}.` }
    default:
      return { field: null, text: apiErrorText(failure) }
  }
}
