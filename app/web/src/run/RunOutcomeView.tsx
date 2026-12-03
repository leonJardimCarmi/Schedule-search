import { Alert, Button, Code, Group, List, Stack, Text } from '@mantine/core'
import { Link } from 'react-router'
import { statusText } from '../result/format.ts'
import { apiErrorText } from './runText.ts'
import { canOpen, type RunOutcome } from './useRun.ts'

interface Props {
  outcome: RunOutcome
  /** Opens a result that ended before this page opened */
  onOpen: () => void
}

/** How the search ended: the result, opened in the app; or why there is none. */
export function RunOutcomeView({ outcome, onOpen }: Props) {
  if (outcome.kind === 'failed') {
    const failure = outcome.error.body?.failure
    return (
      <Alert color="red" title="אין תוצאה">
        <Stack gap="xs">
          <Text>{apiErrorText(outcome.error)}</Text>
          {failure && failure.exitCode !== null && <Text size="sm">קוד היציאה של המנוע: {failure.exitCode}</Text>}
          {failure && failure.messages.length > 0 && (
            <Code block dir="ltr">
              {failure.messages.join('\n')}
            </Code>
          )}
        </Stack>
      </Alert>
    )
  }

  const { result, opened } = outcome
  if (!canOpen(result)) {
    // No schedule to show: input errors, no schedule possible, or stopped too early
    const { diagnostics } = result
    return (
      <Alert color="orange" title={statusText[result.run.status]}>
        {diagnostics.length > 0 && (
          <List size="sm" spacing={4}>
            {diagnostics.map((d, i) => (
              <List.Item key={i}>
                <Text size="sm" dir="ltr" ta="start">
                  {d.severity}: {d.where}: {d.message}
                </Text>
              </List.Item>
            ))}
          </List>
        )}
      </Alert>
    )
  }

  return (
    <Alert color="green" title={opened ? 'התוצאה נפתחה' : 'יש תוצאה מהחיפוש האחרון'}>
      <Stack gap="xs">
        <Text>
          {result.schedules.length} סידורים. {opened && 'הם מוצגים עכשיו בעמוד הראשי ובעמוד הסידורים.'}
        </Text>
        <Group>
          {opened ? (
            <>
              <Button component={Link} to="/">
                לעמוד הראשי
              </Button>
              <Button component={Link} to="/schedules" variant="default">
                להשוואת הסידורים
              </Button>
            </>
          ) : (
            <Button onClick={onOpen}>פתח את התוצאה</Button>
          )}
        </Group>
      </Stack>
    </Alert>
  )
}
