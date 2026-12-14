import { Alert, Button, Card, Group, SegmentedControl, Stack, Table, Text, UnstyledButton } from '@mantine/core'
import { useState } from 'react'
import {
  cellState,
  dayLines,
  linesOutsidePeriod,
  removeLinesOutsidePeriod,
  setDayLines,
  setWholeDay,
  setWholePeriod,
  workableDays,
  type AvailabilityType,
} from '../../problem/availability.ts'
import { useDraft } from '../../problem/draftContext.ts'
import { RoundPanel } from '../../rounds/RoundPanel.tsx'
import { datesOf } from '../../problem/template.ts'
import { dayName, formatDayMonth } from '../../result/format.ts'
import { cellColors, cellMarks, cellNames, typeNames } from './availabilityText.ts'
import { DayEditor } from './DayEditor.tsx'

/** What a click on a cell does: paints a whole day of a type, clears it, or opens the day's hours */
type Brush = AvailabilityType | 'clear' | 'hours'

const brushes: { value: Brush; label: string }[] = [
  { value: 'available', label: `${cellMarks.available} זמין` },
  { value: 'preferred', label: `${cellMarks.preferred} מעדיף` },
  { value: 'unavailable', label: `${cellMarks.unavailable} לא זמין` },
  { value: 'clear', label: 'מחק' },
  { value: 'hours', label: `${cellMarks.hours} שעות` },
]

/** The availability (4.4, A18): a table of employees and days. A brush is
 *  chosen, and a click on a cell paints its whole day; "שעות" opens the
 *  day's lines instead, for hours and doubles. */
export function AvailabilityTab() {
  const { draft, change } = useDraft()
  const [brush, setBrush] = useState<Brush>('available')
  const [open, setOpen] = useState<{ employeeId: number; date: string } | null>(null)
  const dates = datesOf(draft.period)
  const outside = linesOutsidePeriod(draft)
  const without = draft.employees.filter((e) => workableDays(e, dates) === 0)
  const openEmployee = open && draft.employees.find((e) => e.id === open.employeeId)

  function click(employeeId: number, date: string, current: ReturnType<typeof cellState>) {
    if (brush === 'hours') return setOpen({ employeeId, date })
    // The same type again clears the day, so a slip is undone with one more click
    const type = brush === 'clear' || brush === current ? null : brush
    change((d) => setWholeDay(d, employeeId, date, type))
  }

  if (draft.employees.length === 0 || dates.length === 0) {
    return (
      <Card withBorder>
        <Text c="dimmed">{dates.length === 0 ? 'קודם צריך תקופה.' : 'קודם צריך עובדים (בלשונית "עובדים").'}</Text>
      </Card>
    )
  }

  return (
    <Stack>
      <RoundPanel />
      <Card withBorder>
        <Stack>
          <Group justify="space-between">
            {/* Five brushes do not fit a phone: the row scrolls sideways (7.6) */}
            <div style={{ overflowX: 'auto', maxWidth: '100%' }}>
              <SegmentedControl value={brush} onChange={(v) => setBrush(v as Brush)} data={brushes} aria-label="מה לחיצה עושה" />
            </div>
            <Text size="sm" c="dimmed">
              {brush === 'hours'
                ? 'לחיצה על יום פותחת את השורות שלו: שעות וכפולות.'
                : brush === 'clear'
                  ? 'לחיצה על יום מוחקת את הזמינות שלו.'
                  : `לחיצה על יום מסמנת "${typeNames[brush]}" לכל היום. לחיצה נוספת מוחקת.`}
            </Text>
          </Group>

          <Table.ScrollContainer minWidth={200 + dates.length * 34}>
            <Table withColumnBorders style={{ tableLayout: 'fixed' }}>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th w={150}>עובד</Table.Th>
                  {dates.map((date) => (
                    <Table.Th key={date} w={34} ta="center" p={2} title={`${dayName(date)} ${formatDayMonth(date)}`}>
                      <Text size="xs" c="dimmed">
                        {dayName(date).slice(0, 1)}
                      </Text>
                      <Text size="xs">{Number(date.slice(8))}</Text>
                    </Table.Th>
                  ))}
                  <Table.Th w={70}>ימים</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {draft.employees.map((employee) => {
                  const who = employee.name.trim() || `עובד ${employee.id}`
                  return (
                    <Table.Tr key={employee.id}>
                      <Table.Td>
                        <Text size="sm" truncate>
                          {who}
                        </Text>
                        {brush !== 'hours' && (
                          <Button
                            size="compact-xs"
                            variant="subtle"
                            aria-label={`${who}: ${brush === 'clear' ? 'מחק' : typeNames[brush]} בכל התקופה`}
                            onClick={() =>
                              change((d) => setWholePeriod(d, employee.id, dates, brush === 'clear' ? null : brush))
                            }
                          >
                            כל התקופה
                          </Button>
                        )}
                      </Table.Td>
                      {dates.map((date) => {
                        const state = cellState(dayLines(employee, date))
                        const selected = open?.employeeId === employee.id && open.date === date
                        return (
                          <Table.Td key={date} p={0} style={{ background: cellColors[state] }}>
                            <UnstyledButton
                              w="100%"
                              h={34}
                              ta="center"
                              aria-label={`${who}, ${dayName(date)} ${formatDayMonth(date)}: ${cellNames[state]}`}
                              aria-pressed={selected}
                              style={selected ? { outline: '2px solid var(--mantine-color-blue-filled)' } : undefined}
                              onClick={() => click(employee.id, date, state)}
                            >
                              {cellMarks[state]}
                            </UnstyledButton>
                          </Table.Td>
                        )
                      })}
                      <Table.Td>
                        <Text size="sm">{workableDays(employee, dates)}</Text>
                      </Table.Td>
                    </Table.Tr>
                  )
                })}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>

          <Text size="sm" c="dimmed" aria-label="מקרא">
            {(['available', 'preferred', 'unavailable', 'hours', 'none'] as const)
              .map((s) => (s === 'none' ? `ריק: ${cellNames.none}` : `${cellMarks[s]} ${cellNames[s]}`))
              .join(' · ')}
            . "ימים": ימים שהעובד יכול לעבוד בהם.
          </Text>
        </Stack>
      </Card>

      {open && openEmployee && (
        <DayEditor
          title={`${openEmployee.name.trim() || `עובד ${openEmployee.id}`} · ${dayName(open.date)} ${formatDayMonth(open.date)}`}
          date={open.date}
          lines={dayLines(openEmployee, open.date)}
          onChange={(lines) => change((d) => setDayLines(d, open.employeeId, open.date, lines))}
          onClose={() => setOpen(null)}
        />
      )}

      {without.length > 0 && (
        <Alert color="orange" title="עובדים בלי אף יום זמין">
          {without.map((e) => e.name.trim() || `עובד ${e.id}`).join(', ')}: המנוע לא ישבץ אותם בכלל.
        </Alert>
      )}
      {outside > 0 && (
        <Alert color="orange" title={`${outside} שורות זמינות מחוץ לתקופה`}>
          <Group>
            <Text size="sm">המנוע מתעלם מהן.</Text>
            <Button size="xs" variant="light" color="orange" onClick={() => change(removeLinesOutsidePeriod)}>
              מחק אותן
            </Button>
          </Group>
        </Alert>
      )}
    </Stack>
  )
}
