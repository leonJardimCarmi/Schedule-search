import { Stack, Table, Text, Title } from '@mantine/core'
import type { Schedule } from '@schedule-search/shared'
import { scoreText } from './format.ts'
import { isKnownRule, ruleName } from './ruleNames.ts'

const levelText = { medium: 'בינוני', soft: 'רך' } as const

interface Props {
  schedule: Schedule
}

/** Where the score comes from (step 2.3): a row per rule, as the console's
 *  score lines. Penalty = violations × weight, and the penalties of each
 *  level add up to that level of the score (CONTRACT.md). */
export function ScoreBreakdown({ schedule }: Props) {
  return (
    <Stack gap="xs">
      <Title order={3} size="h4">
        הציון: {scoreText(schedule.score)}
      </Title>
      <Table withTableBorder striped aria-label="פירוט הציון">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>כלל</Table.Th>
            <Table.Th>רמה</Table.Th>
            <Table.Th>הפרות</Table.Th>
            <Table.Th>משקל</Table.Th>
            <Table.Th>קנס</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {schedule.rules.map((rule) => (
            <Table.Tr key={rule.name}>
              <Table.Th scope="row" fw={400}>
                {isKnownRule(rule.name) ? ruleName(rule) : <bdi>{ruleName(rule)}</bdi>}
              </Table.Th>
              <Table.Td>{levelText[rule.level]}</Table.Td>
              {rule.weight === 0 ? (
                <Table.Td colSpan={3} c="dimmed">
                  כבוי (משקל 0)
                </Table.Td>
              ) : (
                <>
                  <Table.Td>{rule.violations}</Table.Td>
                  <Table.Td>{rule.weight}</Table.Td>
                  <Table.Td fw={rule.penalty > 0 ? 600 : undefined}>{rule.penalty}</Table.Td>
                </>
              )}
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
      <Text size="sm" c="dimmed">
        קנס = הפרות × משקל. הקנסות של כל רמה מצטרפים לציון שלה, והמשקלים נקבעים בקובץ הבעיה.
      </Text>
    </Stack>
  )
}
