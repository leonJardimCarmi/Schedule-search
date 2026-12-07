import { Card, Group, Loader, Stack, Table, Text } from '@mantine/core'
import type { Manual, Schedule } from '@schedule-search/shared'
import { Violations } from '../../result/Violations.tsx'
import { scoreText } from '../../result/format.ts'
import { ruleName } from '../../result/ruleNames.ts'

interface Props {
  manual: Manual | undefined
  checking: boolean
  /** The engine's schedule it started from, to compare with; null when there is none */
  engine: { schedule: Schedule; label: string } | null
  names: Map<number, string>
}

/** What the engine's check says about the hand-made schedule (5.4, A21):
 *  the hard rules it breaks (D18: said, not blocked), shifts with more people
 *  than wanted, and its score next to the engine's. Every number is the
 *  engine's (D41). */
export function CheckPanel({ manual, checking, engine, names }: Props) {
  if (!manual) return null
  const { overStaffed } = manual
  return (
    <Card withBorder>
      <Stack gap="sm">
        <Group justify="space-between">
          <Text fw={700}>הבדיקה</Text>
          {checking && (
            <Group gap={6}>
              <Loader size="xs" />
              <Text size="sm" c="dimmed">
                בודק את השינוי…
              </Text>
            </Group>
          )}
        </Group>

        <Violations manual={manual} names={names} />

        {overStaffed.length > 0 && (
          <Text size="sm">
            יותר אנשים מהרצוי: {overStaffed.map((o) => `${o.shift} (${o.staff}, הרצוי ${o.wanted})`).join(', ')}
          </Text>
        )}

        <Table withTableBorder aria-label="הציון מול המנוע">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>כלל</Table.Th>
              <Table.Th>הסידור שלך</Table.Th>
              {engine && <Table.Th>{engine.label}</Table.Th>}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            <Table.Tr>
              <Table.Th scope="row">הציון</Table.Th>
              <Table.Td fw={700}>{scoreText(manual.score)}</Table.Td>
              {engine && <Table.Td fw={700}>{scoreText(engine.schedule.score)}</Table.Td>}
            </Table.Tr>
            {manual.rules
              .filter((rule) => rule.weight > 0)
              .map((rule) => {
                const theirs = engine?.schedule.rules.find((r) => r.name === rule.name)
                return (
                  <Table.Tr key={rule.name}>
                    <Table.Th scope="row" fw={400}>
                      {ruleName(rule)}
                    </Table.Th>
                    <Table.Td>{rule.penalty}</Table.Td>
                    {engine && <Table.Td>{theirs?.penalty ?? '—'}</Table.Td>}
                  </Table.Tr>
                )
              })}
          </Table.Tbody>
        </Table>
        <Text size="xs" c="dimmed">
          קנס לכל כלל רך (נמוך יותר טוב יותר). הציון סופר רק כללים רכים: סידור שעובר על חוק קשיח יכול לקבל ציון טוב משל
          המנוע, ולכן ההפרות למעלה הן הדבר הראשון לבדוק.
          {!engine &&
            ' אין כאן סידור של המנוע להשוואה: כשמתחילים מסידור של המנוע ("ערוך את הסידור הזה"), הוא מוצג כאן.'}
        </Text>
      </Stack>
    </Card>
  )
}
