import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from '@dnd-kit/core'
import { Alert, Button, Card, Group, Loader, Stack, Tabs, Text } from '@mantine/core'
import { useNavigate } from 'react-router'
import { applyDrop, type DragSource, type DropTarget } from '../../manual/drop.ts'
import { assign, unassign, type HandMade } from '../../manual/handMade.ts'
import { useHandMade } from '../../manual/handMadeContext.ts'
import { marksOf } from '../../manual/marks.ts'
import { useHandMadeCheck } from '../../manual/useHandMadeCheck.ts'
import type { Draft } from '../../problem/draft.ts'
import { useDraft } from '../../problem/draftContext.ts'
import { formatDayMonth } from '../../result/format.ts'
import { apiErrorText } from '../../run/runText.ts'
import { useState } from 'react'
import { useOpenedResult } from '../../load/openedResult.ts'
import type { Question } from '../../manual/useExplain.ts'
import { ExplainPanel } from './ExplainPanel.tsx'
import { CheckPanel } from './CheckPanel.tsx'
import { EditWeekTable } from './EditWeekTable.tsx'

/** The hand-made schedule, to change (5.3, A21): drag a person from the list
 *  or from a shift to a shift, or to "remove". The table is the engine's own
 *  layout, from the check after every change (5.4). */
export function HandMadeEditor({ draft, handMade }: { draft: Draft; handMade: HandMade }) {
  const { change } = useHandMade()
  const check = useHandMadeCheck(draft, handMade)
  const [question, setQuestion] = useState<Partial<Question>>({})
  const names = new Map(draft.employees.map((e) => [e.id, e.name.trim() || `עובד ${e.id}`]))
  // A small move before a drag starts, so a click on a person's button is still a click
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor),
  )

  function onDragEnd({ active, over }: DragEndEvent) {
    const source = active.data.current as DragSource | undefined
    const target = (over?.data.current as DropTarget | undefined) ?? null
    if (source) change((h) => applyDrop(h, source, target))
  }

  // The engine's schedule it started from, when that result is still the one open
  const { opened } = useOpenedResult()
  const from = handMade.from
  const engineSchedule =
    from && opened?.fileName === from.name && opened.check.ok
      ? opened.check.result.schedules.find((s) => s.rank === from.rank)
      : undefined
  const engine = engineSchedule ? { schedule: engineSchedule, label: `סידור ${engineSchedule.rank} של המנוע` } : null

  // "Use this schedule" (5.6): the check is a whole result of the contract (status
  // "checked", with "manual"), so it opens as the app's result, as a search's does
  const { showResult } = useOpenedResult()
  const { fileName } = useDraft()
  const navigate = useNavigate()
  function use() {
    if (!check.result) return
    const time = new Date().toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })
    showResult(`${fileName ?? 'בעיה'} · ידני · ${time}`, check.result)
    navigate('/')
  }

  const layout = check.result?.layout
  return (
    <DndContext
      sensors={sensors}
      onDragEnd={onDragEnd}
      accessibility={{ announcements: announcements(names), screenReaderInstructions }}
    >
      <Stack>
        <Card withBorder>
          <Stack gap="xs">
            <Group justify="space-between">
              <Text fw={700}>עובדים</Text>
              <RemoveZone />
            </Group>
            <Text size="sm" c="dimmed">
              גוררים עובד מכאן למשמרת, או אדם ממשמרת למשמרת אחרת, או אל "הסר". אפשר גם בלי גרירה: + במשמרת מוסיף, ו־×
              מסיר. במקלדת: Tab עד לשם, רווח מרים, החיצים מזיזים, ורווח מניח.
            </Text>
            <Group gap={6}>
              {draft.employees.map((e) => (
                <ListedEmployee
                  key={e.id}
                  employee={e.id}
                  name={names.get(e.id)!}
                  chosen={question.employee === e.id}
                  onChoose={() => setQuestion((q) => ({ ...q, employee: e.id }))}
                />
              ))}
            </Group>
          </Stack>
        </Card>

        <Group>
          <Button disabled={!check.result?.manual || check.checking || check.error !== null} onClick={use}>
            השתמש בסידור הזה
          </Button>
          <Text size="sm" c="dimmed">
            העמוד הראשי יציג את הסידור הידני, כמו שהמנוע בדק אותו, עם ההפרות שלו.
          </Text>
        </Group>

        <CheckPanel manual={check.result?.manual} checking={check.checking} engine={engine} names={names} />

        <ExplainPanel draft={draft} handMade={handMade} question={question} onQuestion={setQuestion} names={names} />

        {check.error && (
          <Alert color="red" title="הבדיקה לא הצליחה">
            {apiErrorText(check.error)}
          </Alert>
        )}

        {!layout ? (
          !check.error && (
            <Group>
              <Loader size="sm" />
              <Text>המנוע בודק את הסידור…</Text>
            </Group>
          )
        ) : (
          <Tabs defaultValue="0" keepMounted={false}>
            <Tabs.List>
              {layout.weeks.map((week, i) => (
                <Tabs.Tab key={i} value={String(i)}>
                  שבוע {i + 1} ({formatDayMonth(week.days[0].date)})
                </Tabs.Tab>
              ))}
            </Tabs.List>
            {layout.weeks.map((week, i) => (
              <Tabs.Panel key={i} value={String(i)} pt="xs">
                <EditWeekTable
                  week={week}
                  kinds={layout.kinds}
                  draft={draft}
                  handMade={handMade}
                  marks={marksOf(check.result?.manual)}
                  names={names}
                  onAdd={(shift, employee) => change((h) => assign(h, shift, employee))}
                  onRemove={(shift, employee) => change((h) => unassign(h, shift, employee))}
                  onAsk={(shift) => setQuestion((q) => ({ ...q, shift }))}
                />
              </Tabs.Panel>
            ))}
          </Tabs>
        )}
      </Stack>
    </DndContext>
  )
}

/** An employee in the list, dragged into a shift */
function ListedEmployee({
  employee,
  name,
  chosen,
  onChoose,
}: {
  employee: number
  name: string
  chosen: boolean
  onChoose: () => void
}) {
  const source: DragSource = { from: 'list', employee }
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `list|${employee}`, data: source })
  return (
    <Text
      span
      size="sm"
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      aria-label={`${name}, לגרירה למשמרת`}
      aria-pressed={chosen}
      // A click (not a drag) chooses the employee for "למה לא?"
      onClick={onChoose}
      px={8}
      py={2}
      style={{
        border: '1px solid var(--mantine-color-default-border)',
        borderRadius: 12,
        cursor: 'grab',
        touchAction: 'none',
        opacity: isDragging ? 0.4 : 1,
        background: chosen ? 'var(--mantine-color-blue-light)' : undefined,
      }}
    >
      <bdi>{name}</bdi>
    </Text>
  )
}

/** Where a person is dropped to leave their shift */
function RemoveZone() {
  const { setNodeRef, isOver } = useDroppable({ id: 'remove', data: { to: 'remove' } satisfies DropTarget })
  return (
    <Text
      ref={setNodeRef}
      size="sm"
      px="md"
      py={4}
      c="red.8"
      style={{
        border: '1px dashed var(--mantine-color-red-filled)',
        borderRadius: 6,
        background: isOver ? 'var(--mantine-color-red-light)' : undefined,
      }}
    >
      🗑 הסר (גרור לכאן)
    </Text>
  )
}

/** What a screen reader hears while dragging, in Hebrew (dnd-kit's are in English) */
const screenReaderInstructions = {
  draggable: 'כדי להרים, לחצו רווח או Enter. החיצים מזיזים, רווח או Enter מניחים, ו־Escape מבטל.',
}

function announcements(names: Map<number, string>): Announcements {
  const who = (data: unknown) => {
    const source = data as DragSource | undefined
    return source ? (names.get(source.employee) ?? `עובד ${source.employee}`) : ''
  }
  const where = (data: unknown) => {
    const target = data as DropTarget | undefined
    return !target ? 'מחוץ לסידור' : target.to === 'remove' ? 'הסרה' : `המשמרת ${target.shift}`
  }
  return {
    onDragStart: ({ active }) => `הורם: ${who(active.data.current)}`,
    onDragOver: ({ active, over }) => `${who(active.data.current)} מעל ${where(over?.data.current)}`,
    onDragEnd: ({ active, over }) => `${who(active.data.current)} הונח ב${where(over?.data.current)}`,
    onDragCancel: ({ active }) => `בוטל: ${who(active.data.current)} לא זז`,
  }
}
