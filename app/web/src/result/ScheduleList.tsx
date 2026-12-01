import { Anchor, Badge, Group, Stack, Table, Text } from '@mantine/core'
import type { ScheduleSearchResult } from '@schedule-search/shared'
import { Link } from 'react-router'
import { assignmentsText, scoreText, versusBest } from './format.ts'

interface Props {
  result: ScheduleSearchResult
  /** The schedule chosen for use, when the manager chose one (A11) */
  chosenRank?: number
}

/** Every schedule of a result next to the others (A10, step 2.2), as the
 *  console's score line and "Other good schedules" (D39). */
export function ScheduleList({ result, chosenRank }: Props) {
  const { schedules, run } = result
  const best = schedules[0]
  if (!best) return <Text>אין סידורים בקובץ הזה.</Text>

  return (
    <Stack gap="sm">
      <Stack gap={2}>
        <Text size="sm">
          {run.complete
            ? 'החיפוש בדק את כל האפשרויות: סידור 1 הוא הטוב ביותר שיש.'
            : 'החיפוש נעצר לפני הסוף: ייתכן שיש סידור טוב יותר מסידור 1.'}
          {run.options?.minDiff !== undefined &&
            ` כל שני סידורים ברשימה שונים זה מזה בלפחות ${assignmentsText(run.options.minDiff)}.`}
        </Text>
        <Text size="sm" c="dimmed">
          ציון נמוך יותר הוא טוב יותר. משווים קודם את החלק הבינוני (אנשים שחסרים מתחת למינימום), ורק
          כשהוא שווה, את החלק הרך (העדפות, הוגנות, כפולות ועוד).
        </Text>
      </Stack>

      <Table withTableBorder striped aria-label="הסידורים בקובץ">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>סידור</Table.Th>
            <Table.Th>ציון</Table.Th>
            <Table.Th>מול הטוב ביותר</Table.Th>
            <Table.Th>שיבוצים שונים</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {schedules.map((schedule) => (
            <Table.Tr key={schedule.rank}>
              <Table.Th scope="row" fw={400}>
                <Group gap="xs" wrap="nowrap">
                  <Anchor component={Link} to={`/schedules/${schedule.rank}`}>
                    סידור {schedule.rank}
                  </Anchor>
                  {schedule.rank === 1 && (
                    <Badge size="sm" variant="light">
                      הטוב ביותר
                    </Badge>
                  )}
                  {schedule.rank === chosenRank && (
                    <Badge size="sm" variant="light" color="green">
                      בשימוש
                    </Badge>
                  )}
                </Group>
              </Table.Th>
              <Table.Td>{scoreText(schedule.score)}</Table.Td>
              <Table.Td>{schedule.rank === 1 ? '' : versusBest(schedule.score, best.score)}</Table.Td>
              <Table.Td>{schedule.vsBest?.differences ?? ''}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Stack>
  )
}
