import { Alert, Button, Card, Group, Stack, Text, Title } from '@mantine/core'
import type { ScheduleSearchResult } from '@schedule-search/shared'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { LoadError } from './LoadError.tsx'
import { useOpenedResult } from './openedResult.ts'

interface Props {
  children: (result: ScheduleSearchResult, fileName: string) => ReactNode
}

/** A page's content when there is a result; otherwise why not, or what to
 *  do when the business has none yet. Every page that shows the result uses it. */
export function RequireResult({ children }: Props) {
  const { opened, isExample, closeExample } = useOpenedResult()
  if (opened === null) return <NoResultYet />
  if (!opened.check.ok) return <LoadError fileName={opened.fileName} problem={opened.check.problem} />
  return (
    <Stack>
      {isExample && (
        <Alert color="blue" title="זו דוגמה">
          <Group justify="space-between">
            <Text size="sm">בית קפה בדוי, כדי לראות איך נראה סידור. הדוגמה לא נשמרת בחשבון של העסק.</Text>
            <Button size="xs" variant="default" onClick={closeExample}>
              סגור את הדוגמה
            </Button>
          </Group>
        </Alert>
      )}
      {children(opened.check.result, opened.fileName)}
    </Stack>
  )
}

/** A business with no schedule yet (6.4, the user's choice): build one, or look at an example */
function NoResultYet() {
  const { showExample } = useOpenedResult()
  return (
    <Card withBorder maw={560}>
      <Stack>
        <Title order={2}>עוד אין סידור</Title>
        <Text>
          בונים בעיה (תקופה, עובדים, משמרות וזמינות), והמנוע מחפש את הסידורים הטובים ביותר. אפשר גם לפתוח קובץ תוצאה
          שמור.
        </Text>
        <Group>
          <Button component={Link} to="/build">
            לבניית סידור
          </Button>
          <Button variant="default" onClick={() => void showExample()}>
            הצג דוגמה
          </Button>
        </Group>
      </Stack>
    </Card>
  )
}
