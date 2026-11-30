import { Alert, Stack, Title } from '@mantine/core'
import type { ScheduleSearchResult } from '@schedule-search/shared'
import { useMemo } from 'react'
import { formatDate } from './format.ts'
import { Legend } from './Legend.tsx'
import { indexSchedule } from './scheduleIndex.ts'
import { shortNames } from './shortNames.ts'
import { WeekTable } from './WeekTable.tsx'

interface Props {
  result: ScheduleSearchResult
}

/** The best schedule of a result, week after week (step 1.2). Choosing a
 *  week (1.4) and another schedule (stage 2) come later. */
export function ScheduleView({ result }: Props) {
  const { problem, layout, schedules } = result
  const best = schedules[0]

  // Built again only when another file is opened
  const index = useMemo(
    () => (problem && best ? indexSchedule(problem, best) : null),
    [problem, best],
  )
  const names = useMemo(() => shortNames(problem?.employees ?? []), [problem])

  if (!problem || !layout || !best || !index) {
    return <Alert color="gray">אין בקובץ הזה סידור להציג.</Alert>
  }

  return (
    <Stack gap="xl">
      <Legend />
      {layout.weeks.map((week, w) => (
        <Stack key={week.start} gap="xs">
          <Title order={2} size="h4">
            שבוע {w + 1} · {formatDate(week.start)} – {formatDate(week.end)}
          </Title>
          <WeekTable week={week} kinds={layout.kinds} index={index} names={names} />
        </Stack>
      ))}
    </Stack>
  )
}
