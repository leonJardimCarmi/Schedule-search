import { Alert, Anchor, Button, Card, FileButton, Group, Stack, Table, Text } from '@mantine/core'
import { useState } from 'react'
import { Link } from 'react-router'
import { assignmentCount, emptyFor, mismatch } from '../../manual/handMade.ts'
import { useHandMade } from '../../manual/handMadeContext.ts'
import { downloadSchedule, readScheduleFile, type OpenedSchedule } from '../../manual/scheduleFile.ts'
import { useDraft } from '../../problem/draftContext.ts'
import { SchemaErrorList } from '../../problem/SchemaErrorList.tsx'
import { shiftsByDate } from '../../problem/shifts.ts'
import { dayName, formatDayMonth } from '../../result/format.ts'

/** The hand-made schedule (stage 5, A21): where it came from, opening and
 *  saving it as the engine's schedule file, and who works where. Moving
 *  people (drag and drop) comes in 5.3, and the check after every change in 5.4. */
export function EditTab() {
  const { draft } = useDraft()
  const { handMade, replace } = useHandMade()
  const [openError, setOpenError] = useState<{ name: string; problem: Exclude<OpenedSchedule, { ok: true }> } | null>(
    null,
  )
  const [confirmNew, setConfirmNew] = useState(false)

  async function openFile(file: File | null) {
    if (!file) return
    const opened = await readScheduleFile(await file.text(), file.name, draft)
    if (opened.ok) {
      replace(opened.handMade)
      setOpenError(null)
    } else {
      setOpenError({ name: file.name, problem: opened })
    }
  }

  const openButton = (
    <FileButton onChange={openFile} accept="application/json,.json" inputProps={{ 'aria-label': 'קובץ סידור' }}>
      {(props) => (
        <Button variant="default" {...props}>
          פתח קובץ סידור
        </Button>
      )}
    </FileButton>
  )
  const names = new Map(draft.employees.map((e) => [e.id, e.name.trim() || `עובד ${e.id}`]))

  return (
    <Stack>
      {openError && (
        <Alert color="red" title={`לא נפתח: ${openError.name}`}>
          {openError.problem.kind === 'notJson' && <Text>הקובץ הוא לא JSON תקין.</Text>}
          {openError.problem.kind === 'invalid' && (
            <>
              <Text>זה לא קובץ סידור לפי החוזה (schedule.schema.json). אלה המקומות:</Text>
              <SchemaErrorList errors={openError.problem.errors} />
            </>
          )}
          {openError.problem.kind === 'unknownNames' && (
            <Text>אין בבעיה עובדים בשמות האלה: {openError.problem.names.join(', ')}.</Text>
          )}
        </Alert>
      )}

      {handMade === null ? (
        <Card withBorder>
          <Stack>
            <Text>
              עוד אין סידור ידני. אפשר להתחיל מסידור שהמנוע מצא: בעמוד{' '}
              <Anchor component={Link} to="/schedules">
                סידורים
              </Anchor>
              , בסידור שבוחרים, "ערוך את הסידור הזה".
            </Text>
            <Group>
              <Button variant="default" disabled={draft.shifts.length === 0} onClick={() => replace(emptyFor(draft))}>
                התחל מסידור ריק
              </Button>
              {openButton}
            </Group>
          </Stack>
        </Card>
      ) : (
        <>
          <Card withBorder>
            <Stack gap="xs">
              <Group justify="space-between">
                <Text fw={700}>הסידור הידני</Text>
                <Group gap="xs">
                  {openButton}
                  <Button
                    variant="default"
                    onClick={() => downloadSchedule(draft, handMade, handMade.fileName ?? 'schedule.json')}
                  >
                    שמור את הסידור כקובץ
                  </Button>
                  {confirmNew ? (
                    <>
                      <Text size="sm">למחוק את הסידור הידני?</Text>
                      <Button
                        color="red"
                        onClick={() => {
                          replace(null)
                          setConfirmNew(false)
                        }}
                      >
                        כן, למחוק
                      </Button>
                      <Button variant="subtle" onClick={() => setConfirmNew(false)}>
                        ביטול
                      </Button>
                    </>
                  ) : (
                    <Button variant="subtle" color="red" onClick={() => setConfirmNew(true)}>
                      מחק את הסידור הידני
                    </Button>
                  )}
                </Group>
              </Group>
              <Text>
                {handMade.from
                  ? `התחיל מסידור ${handMade.from.rank} של ${handMade.from.name}.`
                  : handMade.fileName
                    ? `נפתח מ־${handMade.fileName}.`
                    : 'התחיל ריק.'}{' '}
                {assignmentCount(handMade)} שיבוצים.
              </Text>
              <MismatchAlert unknown={mismatch(draft, handMade)} />
            </Stack>
          </Card>

          <Card withBorder>
            <Table verticalSpacing={4}>
              <Table.Tbody>
                {shiftsByDate(draft.shifts).map(([date, shifts]) => (
                  <Table.Tr key={date}>
                    <Table.Td w={140}>
                      {dayName(date)} {formatDayMonth(date)}
                    </Table.Td>
                    <Table.Td>
                      <Text size="sm">
                        {shifts
                          .map((s) => {
                            const staff = (handMade.assignments[s.id] ?? []).map((e) => names.get(e) ?? `#${e}`)
                            return `${s.id}: ${staff.length > 0 ? staff.join(', ') : '—'}`
                          })
                          .join(' · ')}
                      </Text>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Card>
        </>
      )}
    </Stack>
  )
}

/** A schedule of another problem: shifts or employees the problem does not have */
function MismatchAlert({ unknown }: { unknown: ReturnType<typeof mismatch> }) {
  if (unknown.unknownShifts.length === 0 && unknown.unknownEmployees.length === 0) return null
  return (
    <Alert color="orange" title="הסידור לא מתאים לבעיה">
      <Stack gap={4}>
        {unknown.unknownShifts.length > 0 && (
          <Text size="sm">
            משמרות שאין בבעיה: {unknown.unknownShifts.slice(0, 5).join(', ')}
            {unknown.unknownShifts.length > 5 && ` ועוד ${unknown.unknownShifts.length - 5}`}
          </Text>
        )}
        {unknown.unknownEmployees.length > 0 && (
          <Text size="sm">עובדים שאין בבעיה: {unknown.unknownEmployees.join(', ')}</Text>
        )}
        <Text size="sm">
          אולי הסידור הוא של בעיה אחרת. אפשר לפתוח את הבעיה שלו ("פתח קובץ בעיה" למעלה). בשמירה ובבדיקה הם לא נכללים.
        </Text>
      </Stack>
    </Alert>
  )
}
