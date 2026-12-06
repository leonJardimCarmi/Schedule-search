import { Button, Card, Checkbox, Group, Select, Stack, Text, TextInput } from '@mantine/core'
import type { AvailabilityLine, AvailabilityType } from '../../problem/availability.ts'
import { shiftProblems } from '../../problem/template.ts'
import { typeNames } from './availabilityText.ts'

interface Props {
  /** "דנה לוי · שני 2.12" */
  title: string
  date: string
  lines: AvailabilityLine[]
  onChange: (lines: AvailabilityLine[]) => void
  onClose: () => void
}

/** The lines of one employee on one day, with hours and doubles (D5, D16) */
export function DayEditor({ title, date, lines, onChange, onClose }: Props) {
  const change = (index: number, line: AvailabilityLine) => onChange(lines.map((l, i) => (i === index ? line : l)))

  return (
    <Card withBorder>
      <Stack>
        <div>
          <Text fw={700}>{title}</Text>
          <Text size="sm" c="dimmed">
            משמרת צריכה שורה של זמין או מעדיף שמכסה את כולה, ו"לא זמין" גובר על השאר. בלי שעות, השורה היא כל היום.
          </Text>
        </div>
        {lines.length === 0 && <Text c="dimmed">אין שורות ביום הזה.</Text>}
        {lines.map((line, i) => {
          const [start = '', end = ''] = (line.time ?? '').split('-')
          const setTime = (time: string) => change(i, { ...line, time })
          const timeError = line.time !== undefined ? shiftProblems({ time: line.time, min: 0, wanted: 0 }).time : undefined
          const n = i + 1
          return (
            <Group key={i} gap="xs" align="flex-start">
              <Select
                aria-label={`סוג, שורה ${n}`}
                value={line.type}
                onChange={(type) => type && change(i, { ...line, type: type as AvailabilityType })}
                data={(['available', 'preferred', 'unavailable'] as const).map((t) => ({ value: t, label: typeNames[t] }))}
                allowDeselect={false}
                w={130}
              />
              <Checkbox
                mt={8}
                label="כל היום"
                checked={line.time === undefined}
                onChange={(e) => {
                  const { time: _time, ...rest } = line
                  change(i, e.currentTarget.checked ? rest : { ...rest, time: '08:00-16:00' })
                }}
              />
              {line.time !== undefined && (
                <>
                  <TextInput
                    type="time"
                    aria-label={`מ־, שורה ${n}`}
                    value={start}
                    onChange={(e) => setTime(`${e.currentTarget.value}-${end}`)}
                    error={timeError}
                    w={120}
                  />
                  <TextInput
                    type="time"
                    aria-label={`עד, שורה ${n}`}
                    value={end}
                    onChange={(e) => setTime(`${start}-${e.currentTarget.value}`)}
                    w={120}
                  />
                </>
              )}
              {line.type !== 'unavailable' && (
                <Checkbox
                  mt={8}
                  label="מאשר כפולה"
                  checked={line.double === true}
                  onChange={(e) => {
                    const { double: _double, ...rest } = line
                    change(i, e.currentTarget.checked ? { ...rest, double: true } : rest)
                  }}
                />
              )}
              <Button variant="subtle" color="red" onClick={() => onChange(lines.filter((_, j) => j !== i))}>
                מחק שורה {n}
              </Button>
            </Group>
          )
        })}
        <Group>
          <Button variant="default" onClick={() => onChange([...lines, { date, type: 'available', time: '08:00-16:00' }])}>
            הוסף שורה
          </Button>
          <Button variant="subtle" onClick={onClose}>
            סגור
          </Button>
        </Group>
      </Stack>
    </Card>
  )
}
