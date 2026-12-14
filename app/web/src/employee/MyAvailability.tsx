import {
  Alert,
  Button,
  Card,
  Checkbox,
  Group,
  SegmentedControl,
  Stack,
  Table,
  Text,
  Textarea,
  TextInput,
  UnstyledButton,
} from '@mantine/core'
import type { DayAnswer, MyRound, Round, RoundShift, ShiftAnswer, Submission } from '@schedule-search/shared'
import { useEffect, useMemo, useState } from 'react'
import { ApiRequestError } from '../api/request.ts'
import { dayName, formatDayMonth } from '../result/format.ts'
import { apiErrorText } from '../run/runText.ts'
import { myApi } from './api.ts'
import {
  answerMarks,
  answerNames,
  answerOf,
  dayOf,
  dayWithBadHours,
  fillUnanswered,
  inRoundOrder,
  nextAnswer,
  rowsOf,
  shiftName,
  shiftsText,
  unanswered,
  weeksOf,
  withAnswer,
  withDay,
} from './myAvailability.ts'

/** The most hours a day may add (the server's limit too) */
const MAX_HOURS = 4

interface Props {
  myRound: MyRound
  /** What the server kept, after they sent */
  onSent: (mine: Submission) => void
}

const dayTitle = (date: string) => `${dayName(date)} ${formatDayMonth(date)}`
const weekTitle = (dates: string[]) => `${formatDayMonth(dates[0])}–${formatDayMonth(dates[dates.length - 1])}`

/**
 * "הזמינות שלי" (A25, steps 7.2 to 7.2c): a table for each week, as the
 * user drew it: the days are the columns, the shifts the rows, and a tap on a
 * shift goes empty, ✓, ★, empty. Below them "a double is fine" and more hours
 * for each day. Nothing goes to the manager until "שלח" (the user's choice);
 * sending again replaces it, until the last day.
 */
export function MyAvailability({ myRound, onSent }: Props) {
  const { round, mine } = myRound
  if (!round) return <Text>אין כרגע הגשה פתוחה. כשהמנהל יפתח הגשה של זמינות, היא תופיע כאן.</Text>
  const period = `${formatDayMonth(round.period.start)} – ${formatDayMonth(round.period.end)}`
  if (!round.open) {
    return (
      <Stack>
        <Alert color="gray">ההגשה לתקופה {period} נסגרה.</Alert>
        {mine ? <SentDays shifts={round.shifts} mine={mine} /> : <Text>לא שלחת זמינות לתקופה הזו.</Text>}
      </Stack>
    )
  }
  return <OpenRound key={round.id} myRound={myRound} period={period} onSent={onSent} />
}

/** What they sent to a round that is closed, day by day: to read, not to change */
function SentDays({ shifts, mine }: { shifts: RoundShift[]; mine: Submission }) {
  const dates = [...new Set([...shifts.map((s) => s.date), ...mine.days.map((d) => d.date)])].sort()
  return (
    <Stack gap={4} component="ul" p={0} m={0} style={{ listStyle: 'none' }} aria-label="מה ששלחת">
      {dates.map((date) => {
        const marked = shifts.flatMap((shift) => {
          const answer = shift.date === date ? answerOf(mine.answers, shift.id) : undefined
          return answer ? [`${shiftName(shift)} ${answerMarks[answer]}`] : []
        })
        const { double, hours = [] } = dayOf(mine.days, date)
        const parts = [...marked, ...(double ? ['כפולה'] : []), ...(hours.length ? [`שעות ${hours.join(', ')}`] : [])]
        return (
          <Text component="li" key={date} size="sm">
            <b>{dayTitle(date)}:</b> {parts.length ? parts.join(' · ') : 'לא סימנת'}
          </Text>
        )
      })}
    </Stack>
  )
}

function OpenRound({ myRound, period, onSent }: Props & { period: string }) {
  const round = myRound.round!
  const sent = myRound.mine
  const weeks = useMemo(() => weeksOf(round.period), [round.period])
  const [week, setWeek] = useState(0)
  const [answers, setAnswers] = useState<ShiftAnswer[]>(sent?.answers ?? [])
  const [days, setDays] = useState<DayAnswer[]>(sent?.days ?? [])
  const [note, setNote] = useState(sent?.note ?? '')
  const [editing, setEditing] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
  const changed =
    !same(inRoundOrder(answers, round.shifts), sent?.answers ?? []) ||
    !same(days, sent?.days ?? []) ||
    note.trim() !== (sent?.note ?? '')
  const notAnswered = unanswered(answers, round.shifts).length
  const badHours = dayWithBadHours(days)

  // Leaving with changes that were not sent asks first (the browser's own question)
  useEffect(() => {
    if (!changed) return
    const ask = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [changed])

  const send = async () => {
    setSending(true)
    setFailure(null)
    try {
      const kept = await myApi.send({
        answers: inRoundOrder(answers, round.shifts),
        days,
        ...(note.trim() && { note: note.trim() }),
      })
      setNote(kept.note ?? '')
      onSent(kept)
    } catch (error) {
      setFailure(error instanceof ApiRequestError ? apiErrorText(error) : 'משהו השתבש.')
    } finally {
      setSending(false)
    }
  }

  const dates = weeks[week] ?? []
  return (
    <Stack>
      <div>
        <Text fw={700}>הזמינות שלך לתקופה {period}</Text>
        <Text size="sm">
          לחיצה על משמרת: ✓ יכול, עוד לחיצה ★ מעדיף, ועוד אחת מנקה. משמרת ריקה היא משמרת שלא תשובץ בה. אפשר לשלוח עד{' '}
          {dayTitle(round.deadline)} (כולל), ולשנות ולשלוח שוב עד אז.
        </Text>
      </div>
      {sent && !changed && (
        <Alert color="green" role="status">
          ✓ שלחת. המנהל רואה את הזמינות שלך.
        </Alert>
      )}
      {sent && changed && (
        <Alert color="yellow" role="status">
          יש שינויים שעוד לא נשלחו. המנהל רואה את מה ששלחת קודם.
        </Alert>
      )}
      <Group>
        <Button
          variant="default"
          onClick={() => setAnswers(fillUnanswered(answers, round.shifts, 'available'))}
          disabled={!notAnswered}
        >
          ✓ בכל המשמרות שלא סימנתי
        </Button>
      </Group>
      {weeks.length > 1 && (
        <div style={{ overflowX: 'auto' }}>
          <SegmentedControl
            aria-label="שבוע"
            value={String(week)}
            onChange={(value) => setWeek(Number(value))}
            data={weeks.map((w, i) => ({ value: String(i), label: weekTitle(w) }))}
            fullWidth
            size="xs"
          />
        </div>
      )}
      <WeekTable
        dates={dates}
        shifts={round.shifts}
        answers={answers}
        days={days}
        editing={editing}
        onAnswer={(shift, type) => setAnswers(withAnswer(answers, shift, type))}
        onDouble={(date, double) => setDays(withDay(days, date, { double }))}
        onEdit={(date) => setEditing(editing === date ? null : date)}
      />
      {editing && dates.includes(editing) && (
        <HoursEditor
          date={editing}
          hours={dayOf(days, editing).hours ?? []}
          onChange={(hours) => setDays(withDay(days, editing, { hours }))}
          onClose={() => setEditing(null)}
        />
      )}
      <Textarea
        label="הערה למנהל (לא חובה)"
        value={note}
        onChange={(e) => setNote(e.currentTarget.value)}
        maxLength={500}
        rows={3}
      />
      {notAnswered > 0 && <Text size="sm">{shiftsText(notAnswered)} לא סומנו. בהן לא תשובץ.</Text>}
      {badHours && (
        <Text size="sm" c="red">
          {badHours.why === 'incomplete'
            ? `בשעות של ${dayTitle(badHours.date)} חסרה שעת התחלה או סוף.`
            : `ב${dayTitle(badHours.date)} אותן שעות פעמיים.`}
        </Text>
      )}
      {failure && <Alert color="red">{failure}</Alert>}
      <Button
        size="md"
        onClick={() => void send()}
        loading={sending}
        disabled={(Boolean(sent) && !changed) || badHours !== null}
      >
        {sent ? 'שלח שוב' : 'שלח למנהל'}
      </Button>
    </Stack>
  )
}

interface WeekTableProps {
  dates: string[]
  shifts: RoundShift[]
  answers: ShiftAnswer[]
  days: DayAnswer[]
  /** Without these the table is to read only: the manager's look at what was sent (7.3) */
  editing?: string | null
  onAnswer?: (shift: string, type: ReturnType<typeof nextAnswer>) => void
  onDouble?: (date: string, double: boolean) => void
  onEdit?: (date: string) => void
}

const cellColor = {
  available: 'var(--mantine-color-green-light)',
  preferred: 'var(--mantine-color-teal-light-hover)',
}

/** One week: a column for each day, a row for each shift, and the rows of the double and the hours */
function WeekTable({ dates, shifts, answers, days, editing, onAnswer, onDouble, onEdit }: WeekTableProps) {
  const rows = rowsOf(shifts, dates)
  const shiftsOn = (date: string) => rows.filter((row) => row.byDate.has(date)).length
  return (
    <Table
      withTableBorder
      withColumnBorders
      horizontalSpacing={2}
      verticalSpacing={2}
      style={{ tableLayout: 'fixed' }}
      aria-label={`השבוע ${weekTitle(dates)}`}
    >
      <Table.Thead>
        <Table.Tr>
          <Table.Th w={64}>
            <Text size="xs">משמרת</Text>
          </Table.Th>
          {dates.map((date) => (
            <Table.Th key={date} ta="center">
              <Text size="xs" fw={700}>
                {dayName(date)}
              </Text>
              <Text size="xs">{formatDayMonth(date)}</Text>
            </Table.Th>
          ))}
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {rows.map((row) => (
          <Table.Tr key={row.name}>
            <Table.Th scope="row">
              <Text size="xs" fw={700}>
                {row.name}
              </Text>
              {row.time && row.time !== row.name && (
                <Text size="xs" c="dimmed" dir="ltr" ta="right">
                  {row.time}
                </Text>
              )}
            </Table.Th>
            {dates.map((date) => {
              const shift = row.byDate.get(date)
              // No shift here: gray, so that an empty shift (white, to tap) does not look like it
              if (!shift) {
                return (
                  <Table.Td
                    key={date}
                    aria-label={`${dayTitle(date)}: אין ${row.name}`}
                    ta="center"
                    c="dimmed"
                    style={{ background: 'var(--mantine-color-gray-light)' }}
                  >
                    —
                  </Table.Td>
                )
              }
              const answer = answerOf(answers, shift.id)
              const name = `${dayTitle(date)}, ${shiftName(shift)} ${shift.time}: ${answer ? answerNames[answer] : 'לא סומן'}`
              if (!onAnswer) {
                return (
                  <Table.Td
                    key={date}
                    ta="center"
                    fz="lg"
                    aria-label={name}
                    style={{ background: answer && cellColor[answer] }}
                  >
                    {answer ? answerMarks[answer] : ''}
                  </Table.Td>
                )
              }
              return (
                <Table.Td key={date} p={0} style={{ background: answer && cellColor[answer] }}>
                  <UnstyledButton
                    w="100%"
                    mih={44}
                    ta="center"
                    fz="lg"
                    aria-label={name}
                    onClick={() => onAnswer(shift.id, nextAnswer(answer))}
                  >
                    {answer ? answerMarks[answer] : ''}
                    {!row.time && (
                      <Text component="span" size="9px" display="block" dir="ltr">
                        {shift.time}
                      </Text>
                    )}
                  </UnstyledButton>
                </Table.Td>
              )
            })}
          </Table.Tr>
        ))}
        <Table.Tr>
          <Table.Th scope="row">
            <Text size="xs">כפולה</Text>
          </Table.Th>
          {dates.map((date) => (
            <Table.Td key={date} ta="center">
              {shiftsOn(date) > 1 && !onDouble && dayOf(days, date).double && (
                <Text size="sm" aria-label={`מוכן לכפולה, ${dayTitle(date)}`}>
                  ✓
                </Text>
              )}
              {shiftsOn(date) > 1 && onDouble && (
                <Checkbox
                  aria-label={`מוכן לכפולה, ${dayTitle(date)}`}
                  checked={dayOf(days, date).double === true}
                  onChange={(e) => onDouble(date, e.currentTarget.checked)}
                  styles={{ body: { justifyContent: 'center' } }}
                />
              )}
            </Table.Td>
          ))}
        </Table.Tr>
        <Table.Tr>
          <Table.Th scope="row">
            <Text size="xs">שעות</Text>
          </Table.Th>
          {dates.map((date) => {
            const count = dayOf(days, date).hours?.length ?? 0
            if (!onEdit) {
              return (
                <Table.Td
                  key={date}
                  ta="center"
                  fz="sm"
                  aria-label={`שעות, ${dayTitle(date)}${count ? `: ${count}` : ''}`}
                >
                  {count ? `◐ ${count}` : ''}
                </Table.Td>
              )
            }
            return (
              <Table.Td key={date} p={0}>
                <UnstyledButton
                  w="100%"
                  mih={36}
                  ta="center"
                  fz="sm"
                  aria-label={`שעות, ${dayTitle(date)}${count ? `: ${count}` : ''}`}
                  aria-expanded={editing === date}
                  onClick={() => onEdit(date)}
                >
                  {count ? `◐ ${count}` : '+'}
                </UnstyledButton>
              </Table.Td>
            )
          })}
        </Table.Tr>
      </Table.Tbody>
    </Table>
  )
}

/**
 * What one employee sent, to read (the manager, 7.3): the same tables they
 * filled, week by week, and below them the hours of each day and the note.
 */
export function SubmissionView({ round, submission }: { round: Round; submission: Submission }) {
  const weeks = useMemo(() => weeksOf(round.period), [round.period])
  const [week, setWeek] = useState(0)
  const dates = weeks[week] ?? []
  const withHours = submission.days.filter((day) => day.hours?.length)
  return (
    <Stack gap="xs">
      {weeks.length > 1 && (
        <div style={{ overflowX: 'auto' }}>
          <SegmentedControl
            aria-label="שבוע"
            value={String(week)}
            onChange={(value) => setWeek(Number(value))}
            data={weeks.map((w, i) => ({ value: String(i), label: weekTitle(w) }))}
            size="xs"
          />
        </div>
      )}
      <WeekTable dates={dates} shifts={round.shifts} answers={submission.answers} days={submission.days} />
      {withHours.length > 0 && (
        <Text size="sm">
          <b>שעות:</b> {withHours.map((day) => `${dayTitle(day.date)} ${(day.hours ?? []).join(', ')}`).join(' · ')}
        </Text>
      )}
      {submission.note && (
        <Text size="sm">
          <b>הערה:</b> <bdi>{submission.note}</bdi>
        </Text>
      )}
    </Stack>
  )
}

/** The hours of one day besides its shifts: "12:00-15:30" and "17:30-00:00" */
function HoursEditor({
  date,
  hours,
  onChange,
  onClose,
}: {
  date: string
  hours: string[]
  onChange: (hours: string[]) => void
  onClose: () => void
}) {
  const title = dayTitle(date)
  const set = (index: number, range: string) => onChange(hours.map((h, i) => (i === index ? range : h)))
  return (
    <Card withBorder>
      <Stack gap="xs">
        <div>
          <Text fw={700}>שעות ב{title}</Text>
          <Text size="sm" c="dimmed">
            שעות שאפשר לעבוד בהן חוץ מהמשמרות שסימנת. תשובץ רק במשמרת שכולה בתוך השעות האלה. סוף לפני ההתחלה הוא אחרי
            חצות.
          </Text>
        </div>
        {hours.map((range, i) => {
          const [start = '', end = ''] = range.split('-')
          const n = i + 1
          return (
            <Group key={i} gap="xs" wrap="nowrap">
              <TextInput
                type="time"
                aria-label={`מ־, שעות ${n}, ${title}`}
                value={start}
                onChange={(e) => set(i, `${e.currentTarget.value}-${end}`)}
                w={130}
              />
              <Text>עד</Text>
              <TextInput
                type="time"
                aria-label={`עד, שעות ${n}, ${title}`}
                value={end}
                onChange={(e) => set(i, `${start}-${e.currentTarget.value}`)}
                w={130}
              />
              <Button
                variant="subtle"
                color="red"
                px={6}
                aria-label={`מחק שעות ${n}, ${title}`}
                onClick={() => onChange(hours.filter((_, j) => j !== i))}
              >
                מחק
              </Button>
            </Group>
          )
        })}
        <Group>
          <Button variant="default" disabled={hours.length >= MAX_HOURS} onClick={() => onChange([...hours, '-'])}>
            הוסף שעות
          </Button>
          <Button variant="subtle" onClick={onClose}>
            סגור
          </Button>
        </Group>
      </Stack>
    </Card>
  )
}
