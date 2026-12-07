import { useDraggable, useDroppable } from '@dnd-kit/core'
import { ActionIcon, Badge, Group, Menu, Table, Text } from '@mantine/core'
import type { Kind, LayoutWeek } from '@schedule-search/shared'
import type { DragSource } from '../../manual/drop.ts'
import type { HandMade } from '../../manual/handMade.ts'
import { markKey, type Marks } from '../../manual/marks.ts'
import type { Draft } from '../../problem/draft.ts'
import { dayName, formatDayMonth } from '../../result/format.ts'
import classes from '../../result/WeekTable.module.css'

interface Props {
  week: LayoutWeek
  kinds: Kind[]
  draft: Draft
  handMade: HandMade
  marks: Marks
  names: Map<number, string>
  onAdd: (shift: string, employee: number) => void
  onRemove: (shift: string, employee: number) => void
  /** "?": who may work this shift, and why not (5.5) */
  onAsk: (shift: string) => void
}

/** One week of the hand-made schedule (5.3, A21): the engine's layout
 *  (D58), with people that can be dragged, shifts to drop them on, and the
 *  same changes by buttons, for the keyboard and for a phone. */
export function EditWeekTable({ week, kinds, draft, handMade, marks, names, onAdd, onRemove, onAsk }: Props) {
  const shifts = new Map(draft.shifts.map((s) => [s.id, s]))
  return (
    <Table withTableBorder withColumnBorders className={classes.table}>
      <Table.Thead>
        <Table.Tr>
          <Table.Th />
          {week.days.map((day) => (
            <Table.Th key={day.date} className={day.inPeriod ? undefined : classes.outside}>
              <Text fw={700} size="sm">
                {dayName(day.date)}
              </Text>
              <Text size="xs" c="dimmed">
                {formatDayMonth(day.date)}
              </Text>
            </Table.Th>
          ))}
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {kinds.map((kind, k) => (
          <Table.Tr key={k}>
            <Table.Th scope="row">
              <Text size="sm">
                <bdi>{kind.time}</bdi>
              </Text>
              {kind.role && (
                <Text size="xs" c="dimmed">
                  <bdi>{kind.role}</bdi>
                </Text>
              )}
            </Table.Th>
            {week.cells[k].map((ids, d) => (
              <Table.Td key={d} className={week.days[d].inPeriod ? undefined : classes.outside} p={4}>
                {ids.map((id) => {
                  const shift = shifts.get(id)
                  if (!shift) return null
                  const staff = handMade.assignments[id] ?? []
                  return (
                    <ShiftDrop
                      key={id}
                      shift={id}
                      label={`${id}, ${dayName(shift.date)} ${formatDayMonth(shift.date)}`}
                    >
                      <ul className={classes.people}>
                        {staff.map((employee) => (
                          <Person
                            key={employee}
                            shift={id}
                            employee={employee}
                            name={names.get(employee) ?? `#${employee}`}
                            mark={marks.get(markKey(id, employee))}
                            onRemove={() => onRemove(id, employee)}
                          />
                        ))}
                      </ul>
                      <Group gap={4} justify="space-between" wrap="nowrap">
                        <Missing count={shift.wanted - staff.length} belowMin={staff.length < shift.min} />
                        <Group gap={2} wrap="nowrap">
                          <ActionIcon size="xs" variant="subtle" aria-label={`למה לא? ${id}`} onClick={() => onAsk(id)}>
                            ?
                          </ActionIcon>
                          <AddMenu
                            shift={id}
                            options={draft.employees.filter((e) => !staff.includes(e.id))}
                            names={names}
                            onAdd={(employee) => onAdd(id, employee)}
                          />
                        </Group>
                      </Group>
                    </ShiftDrop>
                  )
                })}
              </Table.Td>
            ))}
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  )
}

/** A shift, as a place to drop a person on */
function ShiftDrop({ shift, label, children }: { shift: string; label: string; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: `shift|${shift}`, data: { to: 'shift', shift } })
  return (
    <div
      ref={setNodeRef}
      role="group"
      aria-label={label}
      style={{
        minHeight: 32,
        borderRadius: 4,
        outline: isOver ? '2px dashed var(--mantine-color-blue-filled)' : undefined,
      }}
    >
      {children}
    </div>
  )
}

/** A person in a shift: dragged to another shift or to "remove", or removed by its button */
function Person({
  shift,
  employee,
  name,
  mark,
  onRemove,
}: {
  shift: string
  employee: number
  name: string
  mark: { preferred: boolean; double: boolean; breaksRule: boolean } | undefined
  onRemove: () => void
}) {
  const source: DragSource = { from: 'shift', shift, employee }
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `staff|${shift}|${employee}`,
    data: source,
  })
  return (
    <li style={{ opacity: isDragging ? 0.4 : 1 }}>
      <Group gap={2} wrap="nowrap">
        <Text
          span
          size="sm"
          ref={setNodeRef}
          {...listeners}
          {...attributes}
          aria-label={`${name} ב־${shift}, לגרירה`}
          style={{ cursor: 'grab', touchAction: 'none' }}
          c={mark?.breaksRule ? 'red.8' : mark?.preferred ? 'green.8' : undefined}
          fw={mark?.preferred || mark?.breaksRule ? 600 : undefined}
        >
          <bdi>{name}</bdi>
          {mark?.preferred && (
            <span role="img" aria-label="מעדיף" className={classes.star}>
              ★
            </span>
          )}
          {mark?.breaksRule && (
            <span role="img" aria-label="עובר על חוק">
              {' '}
              ✗
            </span>
          )}
        </Text>
        {mark?.double && (
          <Badge size="xs" variant="light" color="gray">
            כפולה
          </Badge>
        )}
        <ActionIcon size="xs" variant="subtle" color="gray" aria-label={`הסר את ${name} מ־${shift}`} onClick={onRemove}>
          ×
        </ActionIcon>
      </Group>
    </li>
  )
}

/** How many are missing, as the console says it (A9): up to "wanted", red below the minimum */
function Missing({ count, belowMin }: { count: number; belowMin: boolean }) {
  if (count <= 0) return <span />
  return (
    <Badge size="xs" color={belowMin ? 'red' : 'yellow'} c={belowMin ? undefined : 'dark'}>
      {count === 1 ? 'חסר 1' : `חסרים ${count}`}
      {belowMin && ' · מתחת למינימום'}
    </Badge>
  )
}

/** Adding a person by a menu, without dragging */
function AddMenu({
  shift,
  options,
  names,
  onAdd,
}: {
  shift: string
  options: { id: number }[]
  names: Map<number, string>
  onAdd: (employee: number) => void
}) {
  return (
    <Menu position="bottom-end" withinPortal>
      <Menu.Target>
        <ActionIcon size="xs" variant="light" aria-label={`הוסף עובד ל־${shift}`} disabled={options.length === 0}>
          +
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown mah={260} style={{ overflowY: 'auto' }}>
        {options.map((e) => (
          <Menu.Item key={e.id} onClick={() => onAdd(e.id)}>
            <bdi>{names.get(e.id)}</bdi>
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  )
}
