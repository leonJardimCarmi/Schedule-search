import { Group, Stack, Text } from '@mantine/core'
import type { WeekSummary as Summary } from '@schedule-search/shared'
import { useId } from 'react'
import { weekLine } from './format.ts'
import classes from './WeekTable.module.css'

interface Props {
  summary: Summary
  names: Map<number, string>
}

/** The week in numbers, as the console's two lines after each week (D42).
 *  Everything comes from the contract (schedules[s].weeks[w]). */
export function WeekSummary({ summary, names }: Props) {
  const labelId = useId()
  return (
    <Stack gap={4} aria-label="סיכום השבוע">
      <Text size="sm">{weekLine(summary)}</Text>
      <Group gap="md" align="baseline">
        <Text size="sm" c="dimmed" id={labelId}>
          משמרות השבוע:
        </Text>
        <Group component="ul" gap="md" aria-labelledby={labelId} className={classes.inline}>
          {summary.perEmployee.map(({ employee, shifts }) => (
            <Text component="li" key={employee} size="sm" c={shifts === 0 ? 'dimmed' : undefined}>
              <bdi>{names.get(employee)}</bdi> {shifts}
            </Text>
          ))}
        </Group>
      </Group>
    </Stack>
  )
}
