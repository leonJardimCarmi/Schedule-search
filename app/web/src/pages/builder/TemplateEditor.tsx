import { Button, Card, Group, SegmentedControl, Stack, Text, TextInput } from '@mantine/core'
import { useState } from 'react'
import { emptyTemplate, templateShiftProblems, threeShiftsTemplate, type TemplateShift, type WeekTemplate } from '../../problem/template.ts'
import { dayNames } from '../../result/format.ts'
import { ShiftFields, type ShiftValues } from './ShiftFields.tsx'

interface Props {
  template: WeekTemplate
  onChange: (template: WeekTemplate) => void
  roles: string[]
}

/** The manager's usual week (4.3, A18): one day of the week at a time */
export function TemplateEditor({ template, onChange, roles }: Props) {
  const [day, setDay] = useState(0)
  const shifts = template.days[day]
  const isEmpty = template.days.every((d) => d.length === 0)

  const setDayShifts = (update: (shifts: TemplateShift[]) => TemplateShift[]) =>
    onChange({ days: template.days.map((s, i) => (i === day ? update(s) : s)) })
  const changeShift = (index: number, changes: Partial<ShiftValues & { code: string; name: string }>) =>
    setDayShifts((s) =>
      s.map((shift, i) => {
        if (i !== index) return shift
        const updated = { ...shift, ...changes }
        if (!updated.role) delete updated.role
        if (!updated.name?.trim()) delete updated.name
        return updated
      }),
    )
  const addShift = () => {
    const used = new Set(shifts.map((s) => s.code))
    let n = shifts.length + 1
    while (used.has(`S${n}`)) n++
    setDayShifts((s) => [...s, { code: `S${n}`, time: '08:00-16:00', min: 1, wanted: 1 }])
  }

  return (
    <Card withBorder>
      <Stack>
        <div>
          <Text fw={700}>השבוע הרגיל</Text>
          <Text size="sm" c="dimmed">
            המשמרות של כל יום בשבוע. זו ברירת המחדל שלך: היא נשמרת, ומשמשת לכל תקופה. הקוד (למשל M) יחד עם התאריך
            הוא המספר של המשמרת, כמו 1202-M. השם (למשל פתיחה) הוא מה שהעובדים רואים כשהם מגישים זמינות.
          </Text>
        </div>

        {isEmpty && (
          <Group>
            <Button variant="light" onClick={() => onChange(threeShiftsTemplate())}>
              התחל משלוש משמרות ביום (07–15, 15–23, 23–07)
            </Button>
          </Group>
        )}

        {/* Seven days do not fit a phone: the row scrolls sideways (7.6) */}
        <div style={{ overflowX: 'auto' }}>
          <SegmentedControl
            value={String(day)}
            onChange={(value) => setDay(Number(value))}
            data={dayNames.map((name, i) => ({ value: String(i), label: `${name} (${template.days[i].length})` }))}
            aria-label="יום בשבוע"
          />
        </div>

        {shifts.length === 0 && <Text c="dimmed">אין משמרות ביום {dayNames[day]}.</Text>}
        {shifts.map((shift, i) => {
          const problems = templateShiftProblems(shift, shifts)
          const who = `${dayNames[day]}, ${shift.code || i + 1}`
          return (
            <Group key={i} gap="xs" align="flex-start">
              <TextInput
                aria-label={`שם, ${dayNames[day]}, משמרת ${i + 1}`}
                value={shift.name ?? ''}
                onChange={(e) => changeShift(i, { name: e.currentTarget.value })}
                placeholder="למשל פתיחה"
                maxLength={40}
                w={120}
              />
              <TextInput
                aria-label={`קוד, ${dayNames[day]}, משמרת ${i + 1}`}
                value={shift.code}
                onChange={(e) => changeShift(i, { code: e.currentTarget.value })}
                error={problems.code}
                w={90}
              />
              <ShiftFields who={who} value={shift} onChange={(c) => changeShift(i, c)} problems={problems} roles={roles} />
              <Button
                variant="subtle"
                color="red"
                aria-label={`מחק את ${who}`}
                onClick={() => setDayShifts((s) => s.filter((_, j) => j !== i))}
              >
                מחק
              </Button>
            </Group>
          )
        })}

        <Group>
          <Button variant="default" onClick={addShift}>
            הוסף משמרת ביום {dayNames[day]}
          </Button>
          <Button
            variant="default"
            disabled={shifts.length === 0}
            onClick={() => onChange({ days: template.days.map(() => shifts.map((s) => ({ ...s }))) })}
          >
            העתק את יום {dayNames[day]} לכל השבוע
          </Button>
          {!isEmpty && (
            <Button variant="subtle" color="gray" onClick={() => onChange(emptyTemplate())}>
              נקה את השבוע
            </Button>
          )}
        </Group>
      </Stack>
    </Card>
  )
}
