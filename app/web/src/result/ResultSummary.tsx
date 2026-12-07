import { Badge, Card, Group, Stack, Text } from '@mantine/core'
import type { ScheduleSearchResult } from '@schedule-search/shared'
import { formatDate, statusText } from './format.ts'

interface Props {
  result: ScheduleSearchResult
}

/** What is in the file, in one card. The file's name is in the header (A10). */
export function ResultSummary({ result }: Props) {
  const { run, problem, schedules } = result
  return (
    <Card withBorder>
      <Stack gap="xs">
        <Group justify="space-between">
          <Text fw={700}>מה יש בקובץ</Text>
          <Badge color={run.status === 'found' ? 'green' : 'orange'}>{statusText[run.status]}</Badge>
        </Group>
        {problem && (
          <Text>
            {formatDate(problem.period.start)} – {formatDate(problem.period.end)} ·{' '}
            {problem.employees.length} עובדים · {problem.shifts.length} משמרות
          </Text>
        )}
        <Text>
          {result.manual ? 'סידור ידני, שנבדק מול החוקים' : `${schedules.length} סידורים בקובץ`}
          {run.complete === false && ' · ייתכן שיש סידור טוב יותר (החיפוש נעצר לפני הסוף)'}
        </Text>
      </Stack>
    </Card>
  )
}
