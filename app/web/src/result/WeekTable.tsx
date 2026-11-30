import { Stack, Table, Text } from '@mantine/core'
import type { Kind, LayoutWeek } from '@schedule-search/shared'
import type { ScheduleIndex } from './scheduleIndex.ts'
import classes from './WeekTable.module.css'

const dayNames = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת']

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
          {week.days.map((day, d) => (
            <Table.Th key={day.date} className={day.inPeriod ? undefined : classes.outside}>
              <Text fw={700} size="sm">
                {dayNames[d]}
              </Text>
              <Text size="xs" c="dimmed">
                {dayMonth(day.date)}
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
              <Table.Td key={d} className={week.days[d].inPeriod ? undefined : classes.outside}>
                {shiftIds.length > 0 && (
                  <Stack component="ul" gap={2} className={classes.people}>
                    {shiftIds.flatMap((id) =>
                      index.staffOf(id).map((person) => (
                        <li key={`${id}-${person.employee}`}>
                          <bdi>{names.get(person.employee)}</bdi>
                        </li>
                      )),
                    )}
                  </Stack>
                )}
              </Table.Td>
            ))}
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  )
}

// "2026-12-06" → "6.12"
function dayMonth(isoDate: string): string {
  const [, month, day] = isoDate.split('-').map(Number)
  return `${day}.${month}`
}
