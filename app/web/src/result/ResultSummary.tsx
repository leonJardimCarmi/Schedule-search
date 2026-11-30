import { Badge, Card, Group, Stack, Text } from '@mantine/core'
import type { ScheduleSearchResult } from '@schedule-search/shared'
import { formatDate, statusText } from './format.ts'

interface Props {
  fileName: string
  result: ScheduleSearchResult
}

/** What is in the file, in one card. The weekly table replaces most of it in step 1.2. */
export function ResultSummary({ fileName, result }: Props) {
  const { run, problem, schedules } = result
  return (
    <Card withBorder>
      <Stack gap="xs">
        <Group justify="space-between">
          <Text fw={700}>
            <bdi>{fileName}</bdi>
          </Text>
          <Badge color={run.status === 'found' ? 'green' : 'orange'}>{statusText[run.status]}</Badge>
        </Group>
        {problem && (
          <Text>
            {formatDate(problem.period.start)} – {formatDate(problem.period.end)} ·{' '}
            {problem.employees.length} עובדים · {problem.shifts.length} משמרות
          </Text>
        )}
        <Text>
          {schedules.length} סידורים בקובץ
          {run.complete === false && ' · ייתכן שיש סידור טוב יותר (החיפוש נעצר לפני הסוף)'}
        </Text>
      </Stack>
    </Card>
  )
}
