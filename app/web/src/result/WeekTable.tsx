import { Table, Text } from '@mantine/core'
import type { Kind, LayoutWeek } from '@schedule-search/shared'
import { dayName, formatDayMonth } from './format.ts'
import type { ScheduleIndex } from './scheduleIndex.ts'
import { ShiftCell } from './ShiftCell.tsx'
import classes from './WeekTable.module.css'

interface Props {
  week: LayoutWeek
  kinds: Kind[]
  index: ScheduleIndex
  names: Map<number, string>
}

/** One week of one schedule: a row per kind of shift, a column per day,
 *  Sunday first (on the right, in a right-to-left page). D42, D44. */
export function WeekTable({ week, kinds, index, names }: Props) {
  return (
    <Table withTableBorder withColumnBorders className={classes.table}>
      <Table.Thead>
        <Table.Tr>
          <Table.Th />
          {week.days.map((day) => (
            <Table.Th key={day.date} className={day.inPeriod ? undefined : classes.outside}>
              <Text fw={700} size="sm">
                {dayName(day.date)}
              </Text>
              <Text size="xs" c="dimmed">
                {formatDayMonth(day.date)}
              </Text>
            </Table.Th>
          ))}
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {kinds.map((kind, k) => (
          <Table.Tr key={k}>
            <Table.Th scope="row">
              <Text size="sm">
                <bdi>{kind.time}</bdi>
              </Text>
              {kind.role && (
                <Text size="xs" c="dimmed">
                  <bdi>{kind.role}</bdi>
                </Text>
              )}
            </Table.Th>
            {week.cells[k].map((shiftIds, d) => (
              <Table.Td
                key={d}
                className={
                  !week.days[d].inPeriod
                    ? classes.outside
                    : shiftIds.some(index.changed)
                      ? classes.changed
                      : undefined
                }
              >
                <ShiftCell shiftIds={shiftIds} index={index} names={names} />
              </Table.Td>
            ))}
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  )
}
