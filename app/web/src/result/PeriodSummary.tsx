import { Badge, Stack, Table, Text, Title } from '@mantine/core'
import type { Problem, ShownSchedule } from '@schedule-search/shared'
import { formatHours } from './format.ts'

interface Props {
  problem: Problem
  schedule: ShownSchedule
}

/** The whole period per employee, and fairness: the console's "Whole
 *  period, per employee" (D42). Everything comes from the contract. */
export function PeriodSummary({ problem, schedule }: Props) {
  const fullName = new Map(problem.employees.map((e) => [e.id, e.name]))
  const fairness = schedule.rules.find((rule) => rule.name === 'fairness')

  return (
    <Stack gap="xs">
      <Title order={2} size="h4">
        כל התקופה
      </Title>
      <Table withTableBorder striped aria-label="כל התקופה, לכל עובד">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>עובד</Table.Th>
            <Table.Th>משמרות</Table.Th>
            <Table.Th>שעות</Table.Th>
            <Table.Th />
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {schedule.employees.map((row) => (
            <Table.Tr key={row.employee}>
              <Table.Th scope="row" fw={400}>
                <bdi>{fullName.get(row.employee)}</bdi>
              </Table.Th>
              <Table.Td>{row.shifts.length}</Table.Td>
              <Table.Td>{formatHours(row.minutes)}</Table.Td>
              <Table.Td>
                {row.belowMinShifts !== undefined && (
                  <Badge color="orange" variant="light">
                    פחות מהמינימום שלו ({row.belowMinShifts})
                  </Badge>
                )}
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
      {/* As the console: only when the rule is on (weight above 0) */}
      {fairness && fairness.weight !== 0 && (
        <Text size="sm">
          הוגנות: {fairness.violations}{' '}
          <Text span size="sm" c="dimmed">
            (0 = המשמרות מחולקות הכי שווה שאפשר)
          </Text>
        </Text>
      )}
    </Stack>
  )
}
