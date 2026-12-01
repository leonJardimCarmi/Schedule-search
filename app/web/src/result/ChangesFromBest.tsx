import { Stack, Table, Text, Title } from '@mantine/core'
import type { Problem, Schedule } from '@schedule-search/shared'
import { assignmentsText, dayName, formatDate, inText, shiftsText } from './format.ts'

interface Props {
  problem: Problem
  schedule: Schedule
}

/** How a schedule differs from the best one (step 2.4), as the console's
 *  lines under each "Other good schedule": every shift that differs, who is
 *  only in the best one (out) and who is only in this one (in). */
export function ChangesFromBest({ problem, schedule }: Props) {
  const { vsBest } = schedule
  if (!vsBest) return null
  const shifts = new Map(problem.shifts.map((s) => [s.id, s]))
  const name = new Map(problem.employees.map((e) => [e.id, e.name]))
  const people = (ids: number[]) =>
    ids.map((id, i) => (
      <span key={id}>
        {i > 0 && ', '}
        <bdi>{name.get(id)}</bdi>
      </span>
    ))

  return (
    <Stack gap="xs">
      <Title order={3} size="h4">
        לעומת סידור 1
      </Title>
      <Text size="sm">
        הסידור הזה שונה מסידור 1 {inText(assignmentsText(vsBest.differences))},{' '}
        {inText(shiftsText(vsBest.changes.length))}:
      </Text>
      <Table withTableBorder striped aria-label="לעומת סידור 1">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>יום</Table.Th>
            <Table.Th>משמרת</Table.Th>
            <Table.Th>יצא (רק בסידור 1)</Table.Th>
            <Table.Th>נכנס (רק בסידור הזה)</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {vsBest.changes.map((change) => {
            const shift = shifts.get(change.shift)
            return (
              <Table.Tr key={change.shift}>
                <Table.Td>
                  {shift && `${dayName(shift.date)} ${formatDate(shift.date)}`}
                </Table.Td>
                <Table.Td>
                  {shift && <bdi>{shift.time}</bdi>}
                  {shift?.role && (
                    <Text span size="xs" c="dimmed" ms={6}>
                      <bdi>{shift.role}</bdi>
                    </Text>
                  )}
                </Table.Td>
                <Table.Td>{people(change.out)}</Table.Td>
                <Table.Td>{people(change.in)}</Table.Td>
              </Table.Tr>
            )
          })}
        </Table.Tbody>
      </Table>
    </Stack>
  )
}
