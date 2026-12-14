import { Alert, Anchor, Button, PasswordInput, SegmentedControl, Stack, Text, TextInput, Title } from '@mantine/core'
import type { Me } from '@schedule-search/shared'
import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ApiRequestError } from '../api/request.ts'
import { apiErrorText } from '../run/runText.ts'
import { authApi } from './api.ts'
import { useAuth } from './authContext.ts'
import { waitText } from './authText.ts'
import { rememberBusinessCode, rememberedBusinessCode } from './businessCode.ts'

type Who = 'manager' | 'employee'

/** Six digits, as the manager gives an activation code ("482-917"), not a password */
export const LOOKS_LIKE_CODE = /^\s*\d{3}[-\s]?\d{3}\s*$/

/** What the activation page gets from here, to fill in */
export interface ActivateWith {
  businessCode: string
  username: string
  code: string
}

/**
 * Signing in (A22): owners and managers with an email, employees with the
 * business's code and their username. A phone that signed in an employee
 * before opens on the employee's form, with the code filled in.
 */
export function LoginPage() {
  const { signedIn } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [who, setWho] = useState<Who>(() => (rememberedBusinessCode() ? 'employee' : 'manager'))
  const [email, setEmail] = useState('')
  const [businessCode, setBusinessCode] = useState(rememberedBusinessCode)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  // An employee who typed the code where the password goes (the first time, there is none yet)
  const [typedCode, setTypedCode] = useState(false)
  const [sending, setSending] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSending(true)
    setError(null)
    setTypedCode(false)
    try {
      let me: Me
      if (who === 'manager') {
        me = await authApi.login({ email, password })
      } else {
        me = await authApi.employeeLogin({ businessCode, username, password })
        rememberBusinessCode(businessCode)
      }
      // AuthLayout then goes on to the page that asked
      signedIn(me)
    } catch (failure) {
      // Told by the shape of what was typed, in the browser: the server says
      // the same for every mistake, so it does not tell which accounts exist
      const wrong = failure instanceof ApiRequestError && failure.body?.error === 'wrongSignIn'
      if (who === 'employee' && wrong && LOOKS_LIKE_CODE.test(password)) setTypedCode(true)
      else setError(loginErrorText(failure, who))
      setSending(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <Stack>
        <Title order={2} size="h3">
          כניסה
        </Title>
        <SegmentedControl
          value={who}
          onChange={(value) => {
            setWho(value as Who)
            setError(null)
          }}
          data={[
            { value: 'manager', label: 'בעלים או מנהל' },
            { value: 'employee', label: 'עובד' },
          ]}
          aria-label="מי נכנס"
        />
        {error && (
          <Alert color="red" role="alert">
            {error}
          </Alert>
        )}
        {typedCode && (
          <Alert color="yellow" role="alert" title="נראה שהקלדת קוד הפעלה">
            <Stack gap="xs">
              <Text size="sm">בפעם הראשונה (או אחרי קוד חדש מהמנהל) עוד אין סיסמה: נכנסים עם הקוד, ובוחרים סיסמה.</Text>
              <Button
                size="xs"
                w="fit-content"
                onClick={() => {
                  const state: ActivateWith = { businessCode, username, code: password.trim() }
                  navigate('/activate', { state })
                }}
              >
                לכניסה עם קוד
              </Button>
            </Stack>
          </Alert>
        )}
        {who === 'manager' ? (
          <TextInput
            label="מייל"
            type="email"
            autoComplete="username"
            dir="ltr"
            required
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
          />
        ) : (
          <>
            <TextInput
              label="קוד העסק"
              description="המנהל נתן אותו יחד עם שם המשתמש"
              dir="ltr"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={businessCode}
              onChange={(e) => setBusinessCode(e.currentTarget.value)}
            />
            <TextInput
              label="שם משתמש"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={username}
              onChange={(e) => setUsername(e.currentTarget.value)}
            />
          </>
        )}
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
        {who === 'manager' ? (
          <>
            <Anchor component={Link} to="/forgot" size="sm">
              שכחתי סיסמה
            </Anchor>
            <Text size="sm">
              עסק חדש?{' '}
              <Anchor component={Link} to="/signup" state={location.state}>
                פתיחת חשבון
              </Anchor>
            </Text>
          </>
        ) : (
          <Text size="sm">
            פעם ראשונה, או שקיבלת קוד חדש מהמנהל?{' '}
            <Anchor component={Link} to="/activate">
              כניסה עם קוד
            </Anchor>
          </Text>
        )}
      </Stack>
    </form>
  )
}

function loginErrorText(failure: unknown, who: Who): string {
  if (!(failure instanceof ApiRequestError)) return 'משהו השתבש. נסה שוב.'
  switch (failure.body?.error) {
    case 'wrongSignIn':
      return who === 'manager' ? 'המייל או הסיסמה שגויים.' : 'קוד העסק, שם המשתמש או הסיסמה שגויים.'
    case 'tooManyAttempts':
      return `יותר מדי ניסיונות כניסה. נסה שוב ${waitText(failure.body.retryAfterSeconds)}.`
    default:
      return apiErrorText(failure)
  }
}
