import { Alert, Stack, Tabs, Text, Title } from '@mantine/core'
import type { ScheduleSearchResult, ShownSchedule } from '@schedule-search/shared'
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
  /** Which schedule of the result: the chosen one, or one being looked at */
  schedule: ShownSchedule
}

/** One schedule of a result, one week at a time, and the whole period
 *  (steps 1.2–1.5). */
export function ScheduleView({ result, schedule }: Props) {
  const { problem, layout } = result
  // Tabs keep their value as text; "0" is the first week
  const [week, setWeek] = useState('0')

  // Built again only when another file is opened
  const index = useMemo(
    () => (problem && schedule ? indexSchedule(problem, schedule) : null),
    [problem, schedule],
  )
  const names = useMemo(() => shortNames(problem?.employees ?? []), [problem])

  if (!problem || !layout || !schedule || !index) {
    return <Alert color="gray">אין בקובץ הזה סידור להציג.</Alert>
  }

  return (
    <Stack>
      <Legend
        showChanges={schedule.vsBest !== undefined}
        showBreaks={schedule.shifts.some((s) => s.staff.some((p) => p.breaksRule))}
      />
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
              <WeekSummary summary={schedule.weeks[i]} names={names} />
            </Stack>
          </Tabs.Panel>
        ))}
      </Tabs>
      <PeriodSummary problem={problem} schedule={schedule} />
    </Stack>
  )
}
