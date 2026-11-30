import { Alert, Stack, Tabs, Text, Title } from '@mantine/core'
import type { ScheduleSearchResult } from '@schedule-search/shared'
import { useMemo, useState } from 'react'
import { formatDate, formatDayMonth } from './format.ts'
import { Legend } from './Legend.tsx'
import { PeriodSummary } from './PeriodSummary.tsx'
import { indexSchedule } from './scheduleIndex.ts'
import { shortNames } from './shortNames.ts'
import { WeekSummary } from './WeekSummary.tsx'
import { WeekTable } from './WeekTable.tsx'

interface Props {
  result: ScheduleSearchResult
}

/** The best schedule of a result, one week at a time, and the whole
 *  period (steps 1.2–1.5).
 *  Choosing another schedule comes in stage 2. */
export function ScheduleView({ result }: Props) {
  const { problem, layout, schedules } = result
  const best = schedules[0]
  // Tabs keep their value as text; "0" is the first week
  const [week, setWeek] = useState('0')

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
    <Stack>
      <Legend />
      {/* keepMounted off: only the week on screen is drawn */}
      <Tabs value={week} onChange={(value) => setWeek(value ?? '0')} keepMounted={false}>
        <Tabs.List>
          {layout.weeks.map((w, i) => (
            <Tabs.Tab key={w.start} value={String(i)}>
              <Text size="sm" fw={600}>
                שבוע {i + 1}
              </Text>
              <Text size="xs" c="dimmed">
                {formatDayMonth(w.start)} – {formatDayMonth(w.end)}
              </Text>
            </Tabs.Tab>
          ))}
        </Tabs.List>

        {layout.weeks.map((w, i) => (
          <Tabs.Panel key={w.start} value={String(i)} pt="md">
            <Stack gap="sm">
              <Title order={2} size="h4">
                שבוע {i + 1} · {formatDate(w.start)} – {formatDate(w.end)}
              </Title>
              <WeekTable week={w} kinds={layout.kinds} index={index} names={names} />
              <WeekSummary summary={best.weeks[i]} names={names} />
            </Stack>
          </Tabs.Panel>
        ))}
      </Tabs>
      <PeriodSummary problem={problem} schedule={best} />
    </Stack>
  )
}
