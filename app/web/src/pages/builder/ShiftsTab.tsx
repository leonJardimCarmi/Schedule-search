import { Alert, Button, Card, Group, Loader, Stack, Table, Text } from '@mantine/core'
import { useState } from 'react'
import { useSyncedDocument } from '../../documents/useSyncedDocument.ts'
import { periodDays } from '../../problem/draft.ts'
import { useDraft } from '../../problem/draftContext.ts'
import { allRoles } from '../../problem/employees.ts'
import {
  addShift,
  removeShift,
  removeShiftsOutsidePeriod,
  shiftsByDate,
  shiftsOutsidePeriod,
  updateShift,
} from '../../problem/shifts.ts'
import { emptyTemplate, shiftProblems, shiftsFromTemplate, templateIsValid, type WeekTemplate } from '../../problem/template.ts'
import { asTemplate } from '../../problem/templateStorage.ts'
import { dayName, formatDayMonth } from '../../result/format.ts'
import { ShiftFields } from './ShiftFields.tsx'
import { TemplateEditor } from './TemplateEditor.tsx'

/** The shifts (4.3, A18): the usual week, the shifts of the period made
 *  from it, and a change to any one of them (a holiday, a special day). */
export function ShiftsTab() {
  const { draft, change } = useDraft()
  // The manager's default, kept in the business's account (step 6.4)
  const [stored, saveTemplate] = useSyncedDocument<WeekTemplate>('template', asTemplate)
  const [empty] = useState(emptyTemplate)
  const template = (stored.status === 'ready' && stored.value) || empty
  const [confirmMake, setConfirmMake] = useState(false)
  const [openDate, setOpenDate] = useState<string | null>(null)

  const roles = allRoles(draft)
  const days = periodDays(draft.period)
  const templateEmpty = template.days.every((d) => d.length === 0)
  const canMake = days > 0 && !templateEmpty && templateIsValid(template)
  const outside = shiftsOutsidePeriod(draft)

  function make() {
    change((d) => ({ ...d, shifts: shiftsFromTemplate(d.period, template) }))
    setConfirmMake(false)
    setOpenDate(null)
  }

  return (
    <Stack>
      {stored.status === 'ready' ? (
        <TemplateEditor template={template} onChange={saveTemplate} roles={roles} />
      ) : stored.status === 'loading' ? (
        <Loader size="sm" aria-label="טוען את השבוע הרגיל" />
      ) : (
        <Alert color="red">לא הצלחנו לטעון את השבוע הרגיל מהשרת.</Alert>
      )}

      <Card withBorder>
        <Stack>
          <Text fw={700}>משמרות התקופה</Text>
          <Text>
            {draft.shifts.length === 0 ? 'עוד אין משמרות.' : `${draft.shifts.length} משמרות.`}{' '}
            {days > 0 && `התקופה: ${days} ימים.`}
          </Text>
          <Group>
            {confirmMake ? (
              <>
                <Text size="sm">להחליף את {draft.shifts.length} המשמרות שכבר יש?</Text>
                <Button color="red" onClick={make}>
                  כן, לבנות מחדש
                </Button>
                <Button variant="subtle" onClick={() => setConfirmMake(false)}>
                  ביטול
                </Button>
              </>
            ) : (
              <Button disabled={!canMake} onClick={() => (draft.shifts.length > 0 ? setConfirmMake(true) : make())}>
                בנה את משמרות התקופה מהשבוע הרגיל
              </Button>
            )}
            {!canMake && (
              <Text size="sm" c="dimmed">
                {days === 0
                  ? 'קודם צריך תקופה.'
                  : templateEmpty
                    ? 'קודם צריך משמרות בשבוע הרגיל.'
                    : 'יש בשבוע הרגיל שדות לתיקון.'}
              </Text>
            )}
          </Group>

          {outside.length > 0 && (
            <Alert color="orange" title={`${outside.length} משמרות מחוץ לתקופה`}>
              <Group>
                <Text size="sm">המנוע לא מקבל משמרת שהתאריך שלה לא בתקופה.</Text>
                <Button size="xs" variant="light" color="orange" onClick={() => change(removeShiftsOutsidePeriod)}>
                  מחק אותן
                </Button>
              </Group>
            </Alert>
          )}

          {draft.shifts.length > 0 && (
            <Table verticalSpacing={4}>
              <Table.Tbody>
                {shiftsByDate(draft.shifts).map(([date, shifts]) => (
                  <Table.Tr key={date}>
                    <Table.Td w={140} style={{ verticalAlign: 'top' }}>
                      {dayName(date)} {formatDayMonth(date)}
                    </Table.Td>
                    <Table.Td>
                      {openDate === date ? (
                        <Stack gap="xs">
                          {shifts.map((shift) => {
                            const who = `${formatDayMonth(date)}, ${shift.id}`
                            return (
                              <Group key={shift.id} gap="xs" align="flex-start" wrap="nowrap">
                                <Text w={90} pt={6} dir="ltr">
                                  {shift.id}
                                </Text>
                                <ShiftFields
                                  who={who}
                                  value={shift}
                                  onChange={(c) => change((d) => updateShift(d, shift.id, c))}
                                  problems={shiftProblems(shift)}
                                  roles={roles}
                                />
                                <Button
                                  variant="subtle"
                                  color="red"
                                  aria-label={`מחק את ${shift.id}`}
                                  onClick={() => change((d) => removeShift(d, shift.id))}
                                >
                                  מחק
                                </Button>
                              </Group>
                            )
                          })}
                          <Group>
                            <Button size="xs" variant="default" onClick={() => change((d) => addShift(d, date))}>
                              הוסף משמרת ב־{formatDayMonth(date)}
                            </Button>
                            <Button size="xs" variant="subtle" onClick={() => setOpenDate(null)}>
                              סגור
                            </Button>
                          </Group>
                        </Stack>
                      ) : (
                        <Group justify="space-between" wrap="nowrap">
                          <Text size="sm">
                            {shifts.map((s) => `${s.time} (${s.min}–${s.wanted}${s.role ? `, ${s.role}` : ''})`).join(' · ')}
                          </Text>
                          <Button size="xs" variant="subtle" onClick={() => setOpenDate(date)}>
                            ערוך את {formatDayMonth(date)}
                          </Button>
                        </Group>
                      )}
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          )}
        </Stack>
      </Card>
    </Stack>
  )
}
