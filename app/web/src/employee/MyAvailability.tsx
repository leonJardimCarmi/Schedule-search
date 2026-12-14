import { Alert, Badge, Button, Card, Checkbox, Group, Stack, Text, Textarea, TextInput } from '@mantine/core'
import type { DayAnswer, MyRound, RoundShift, ShiftAnswer, Submission } from '@schedule-search/shared'
import { useEffect, useMemo, useState } from 'react'
import { ApiRequestError } from '../api/request.ts'
import { cellMarks, typeNames } from '../pages/builder/availabilityText.ts'
import { dayName, formatDayMonth } from '../result/format.ts'
import { apiErrorText } from '../run/runText.ts'
import { myApi } from './api.ts'
import {
  answerOf,
  answerText,
  dayOf,
  fillUnanswered,
  inRoundOrder,
  shiftName,
  shiftsByDate,
  shiftsText,
  unanswered,
  withAnswer,
  withDay,
  type AnswerType,
} from './myAvailability.ts'

const TYPES = ['available', 'preferred', 'unavailable'] as const

interface Props {
  myRound: MyRound
  /** What the server kept, after they sent */
  onSent: (mine: Submission) => void
}

const dayTitle = (date: string) => `${dayName(date)} ${formatDayMonth(date)}`

/**
 * "הזמינות שלי" (A25, steps 7.2 and 7.2b): the round's shifts, day by day,
 * with big buttons for each shift, and a note and "a double is fine" for a
 * day. Nothing goes to the manager until "שלח" (the user's choice); sending
 * again replaces it, until the last day.
 */
export function MyAvailability({ myRound, onSent }: Props) {
  const { round, mine } = myRound
  if (!round) return <Text>אין כרגע הגשה פתוחה. כשהמנהל יפתח הגשה של זמינות, היא תופיע כאן.</Text>
  const period = `${formatDayMonth(round.period.start)} – ${formatDayMonth(round.period.end)}`
  if (!round.open) {
    return (
      <Stack>
        <Alert color="gray">ההגשה לתקופה {period} נסגרה.</Alert>
        {mine ? <SentShifts shifts={round.shifts} mine={mine} /> : <Text>לא שלחת זמינות לתקופה הזו.</Text>}
      </Stack>
    )
  }
  return <OpenRound key={round.id} myRound={myRound} period={period} onSent={onSent} />
}

/** What they sent to a round that is closed: to read, not to change */
function SentShifts({ shifts, mine }: { shifts: RoundShift[]; mine: Submission }) {
  return (
    <Stack gap={4} component="ul" p={0} m={0} style={{ listStyle: 'none' }} aria-label="מה ששלחת">
      {shiftsByDate(shifts).map(([date, dayShifts]) => {
        const day = dayOf(mine.days, date)
        return (
          <Text component="li" key={date} size="sm">
            <b>{dayTitle(date)}:</b>{' '}
            {dayShifts
              .map((shift) => `${shiftName(shift)}: ${answerText(answerOf(mine.answers, shift.id))}`)
              .join(' · ')}
            {day.double && ' · מוכן לכפולה'}
            {day.note && ` · "${day.note}"`}
          </Text>
        )
      })}
    </Stack>
  )
}

function OpenRound({ myRound, period, onSent }: Props & { period: string }) {
  const round = myRound.round!
  const sent = myRound.mine
  const byDate = useMemo(() => shiftsByDate(round.shifts), [round.shifts])
  const [answers, setAnswers] = useState<ShiftAnswer[]>(sent?.answers ?? [])
  const [days, setDays] = useState<DayAnswer[]>(sent?.days ?? [])
  const [note, setNote] = useState(sent?.note ?? '')
  const [sending, setSending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
  const changed =
    !same(inRoundOrder(answers, round.shifts), sent?.answers ?? []) ||
    !same(days, sent?.days ?? []) ||
    note.trim() !== (sent?.note ?? '')
  const notAnswered = unanswered(answers, round.shifts).length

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
      setDays(kept.days)
      setNote(kept.note ?? '')
      onSent(kept)
    } catch (error) {
      setFailure(error instanceof ApiRequestError ? apiErrorText(error) : 'משהו השתבש.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Stack>
      <div>
        <Text fw={700}>הזמינות שלך לתקופה {period}</Text>
        <Text size="sm">
          אפשר לשלוח עד {dayTitle(round.deadline)} (כולל), ולשנות ולשלוח שוב עד אז. משמרת שלא סימנת היא משמרת שלא תשובץ
          בה.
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
          זמין בכל המשמרות שלא סימנתי
        </Button>
      </Group>
      <Stack gap="xs" component="ul" p={0} m={0} style={{ listStyle: 'none' }} aria-label="הימים">
        {byDate.map(([date, dayShifts]) => (
          <DayCard
            key={date}
            date={date}
            shifts={dayShifts}
            answers={answers}
            day={dayOf(days, date)}
            onAnswer={(shift, type) => setAnswers(withAnswer(answers, shift, type))}
            onDay={(changes) => setDays(withDay(days, date, changes))}
          />
        ))}
      </Stack>
      <Textarea
        label="הערה כללית למנהל (לא חובה)"
        value={note}
        onChange={(e) => setNote(e.currentTarget.value)}
        maxLength={500}
        rows={3}
      />
      {notAnswered > 0 && <Text size="sm">{shiftsText(notAnswered)} לא סומנו. בהן לא תשובץ.</Text>}
      {failure && <Alert color="red">{failure}</Alert>}
      <Button size="md" onClick={() => void send()} loading={sending} disabled={Boolean(sent) && !changed}>
        {sent ? 'שלח שוב' : 'שלח למנהל'}
      </Button>
    </Stack>
  )
}

interface DayCardProps {
  date: string
  shifts: RoundShift[]
  answers: ShiftAnswer[]
  day: DayAnswer
  onAnswer: (shift: string, type: AnswerType | null) => void
  onDay: (changes: Omit<DayAnswer, 'date'>) => void
}

/** One day: a row for each shift, and below them what they say about the day */
function DayCard({ date, shifts, answers, day, onAnswer, onDay }: DayCardProps) {
  const title = dayTitle(date)
  const [more, setMore] = useState(Boolean(day.note || day.double))
  return (
    <Card withBorder padding="sm" component="li" aria-label={title}>
      <Text fw={700} mb={4}>
        {title}
      </Text>
      <Stack gap="sm">
        {shifts.map((shift) => {
          const answer = answerOf(answers, shift.id)
          const who = `${title} ${shiftName(shift)}`
          return (
            <div key={shift.id} role="group" aria-label={who}>
              <Group gap="xs" justify="space-between" wrap="nowrap">
                <Group gap={6} wrap="nowrap">
                  <Text fw={600}>{shiftName(shift)}</Text>
                  {shift.name && (
                    <Text size="sm" c="dimmed">
                      {shift.time}
                    </Text>
                  )}
                  {shift.role && (
                    <Badge size="sm" variant="light">
                      {shift.role}
                    </Badge>
                  )}
                </Group>
                <Text size="xs" c={answer ? undefined : 'dimmed'} ta="end">
                  {answerText(answer)}
                </Text>
              </Group>
              <Group gap={6} mt={4} grow>
                {TYPES.map((type) => (
                  <Button
                    key={type}
                    size="md"
                    px={4}
                    variant={answer === type ? 'filled' : 'default'}
                    color={type === 'unavailable' ? 'red' : type === 'preferred' ? 'teal' : 'green'}
                    aria-pressed={answer === type}
                    aria-label={`${typeNames[type]}, ${who}`}
                    onClick={() => onAnswer(shift.id, answer === type ? null : type)}
                  >
                    {cellMarks[type]} {typeNames[type]}
                  </Button>
                ))}
              </Group>
            </div>
          )
        })}
        {more ? (
          <Stack gap="xs">
            <TextInput
              label="הערה ליום הזה"
              aria-label={`הערה, ${title}`}
              placeholder="למשל: יכול רק עד 15:00"
              value={day.note ?? ''}
              onChange={(e) => onDay({ note: e.currentTarget.value })}
              maxLength={200}
            />
            {shifts.length > 1 && (
              <Checkbox
                label="מוכן לכפולה ביום הזה"
                aria-label={`מוכן לכפולה, ${title}`}
                checked={day.double === true}
                onChange={(e) => onDay({ double: e.currentTarget.checked })}
              />
            )}
          </Stack>
        ) : (
          <Button variant="subtle" size="xs" onClick={() => setMore(true)} aria-label={`הערה ליום, ${title}`}>
            + הערה ליום{shifts.length > 1 ? ' או כפולה' : ''}
          </Button>
        )}
      </Stack>
    </Card>
  )
}
