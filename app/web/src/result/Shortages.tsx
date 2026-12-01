import { Alert, Table, Text } from '@mantine/core'
import type { ScheduleSearchResult } from '@schedule-search/shared'
import { dayName, formatDate, shiftsText } from './format.ts'
import { shortageNeeds, shortageReason } from './shortageText.ts'

interface Props {
  result: ScheduleSearchResult
}

/** The shifts that can never reach their minimum (step 2.6, D25), and why.
 *  They belong to the problem, not to a schedule, so they are the same in
 *  every schedule (A10): shown on the main page and on each schedule's page. */
export function Shortages({ result }: Props) {
  const shortages = result.shortages ?? []
  if (shortages.length === 0 || !result.problem) return null
  const shifts = new Map(result.problem.shifts.map((s) => [s.id, s]))

  return (
    <Alert
      color="red"
      title={`${shiftsText(shortages.length)} שאי אפשר לאייש עד המינימום`}
      aria-label="משמרות שאי אפשר לאייש"
    >
      <Text size="sm" mb="xs">
        אין מספיק אנשים שיכולים לעבוד בהן. המנוע שיבץ בהן כמה שאפשר, ושאר הסידור נבנה סביבן. צריך
        להשלים אותן ביד.
      </Text>
      <Table aria-label="החורים">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>יום</Table.Th>
            <Table.Th>משמרת</Table.Th>
            <Table.Th>כמה</Table.Th>
            <Table.Th>למה</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {shortages.map((shortage) => {
            const shift = shifts.get(shortage.shift)
            return (
              <Table.Tr key={shortage.shift}>
                <Table.Td>{shift && `${dayName(shift.date)} ${formatDate(shift.date)}`}</Table.Td>
                <Table.Td>
                  {shift && <bdi>{shift.time}</bdi>}
                  {shift?.role && (
                    <Text span size="xs" c="dimmed" ms={6}>
                      <bdi>{shift.role}</bdi>
                    </Text>
                  )}
                </Table.Td>
                <Table.Td>{shortageNeeds(shortage)}</Table.Td>
                <Table.Td>{shortageReason(shortage, shift?.role)}</Table.Td>
              </Table.Tr>
            )
          })}
        </Table.Tbody>
      </Table>
    </Alert>
  )
}
