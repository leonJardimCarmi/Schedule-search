import { Alert, Button, Card, Group, Stack, Text, Textarea } from '@mantine/core'
import type { AvailabilityLine, MyRound, Submission } from '@schedule-search/shared'
import { useEffect, useMemo, useState } from 'react'
import { ApiRequestError } from '../api/request.ts'
import { DayEditor } from '../pages/builder/DayEditor.tsx'
import { cellMarks, typeNames } from '../pages/builder/availabilityText.ts'
import { cellState } from '../problem/availability.ts'
import { datesOf } from '../problem/template.ts'
import { dayName, formatDayMonth } from '../result/format.ts'
import { apiErrorText } from '../run/runText.ts'
import { myApi } from './api.ts'
import { dayText, daysText, fillUnmarked, linesOn, unmarkedDates, wholeDay, withDay } from './myAvailability.ts'

const TYPES = ['available', 'preferred', 'unavailable'] as const

interface Props {
  myRound: MyRound
  /** What the server kept, after they sent */
  onSent: (mine: Submission) => void
}

const dayTitle = (date: string) => `${dayName(date)} ${formatDayMonth(date)}`

/**
 * "הזמינות שלי" (A25, step 7.2): a day on each row, with big buttons for a
 * whole day, and "שעות" for anything else. Nothing goes to the manager until
 * "שלח" (the user's choice); sending again replaces it, until the last day.
 */
export function MyAvailability({ myRound, onSent }: Props) {
  const { round, mine } = myRound
  if (!round) return <Text>אין כרגע הגשה פתוחה. כשהמנהל יפתח הגשה של זמינות, היא תופיע כאן.</Text>
  const period = `${formatDayMonth(round.period.start)} – ${formatDayMonth(round.period.end)}`
  if (!round.open) {
    return (
      <Stack>
        <Alert color="gray">ההגשה לתקופה {period} נסגרה.</Alert>
        {mine ? <SentDays lines={mine.lines} dates={datesOf(round.period)} /> : <Text>לא שלחת זמינות לתקופה הזו.</Text>}
      </Stack>
    )
  }
  return <OpenRound key={round.id} myRound={myRound} period={period} onSent={onSent} />
}

/** What they sent to a round that is closed: to read, not to change */
function SentDays({ lines, dates }: { lines: AvailabilityLine[]; dates: string[] }) {
  return (
    <Stack gap={4} component="ul" p={0} m={0} style={{ listStyle: 'none' }} aria-label="מה ששלחת">
      {dates.map((date) => (
        <Text component="li" key={date} size="sm">
          <b>{dayTitle(date)}:</b> {dayText(linesOn(lines, date))}
        </Text>
      ))}
    </Stack>
  )
}

function OpenRound({ myRound, period, onSent }: Props & { period: string }) {
  const round = myRound.round!
  const sent = myRound.mine
  const dates = useMemo(() => datesOf(round.period), [round.period])
  const [lines, setLines] = useState<AvailabilityLine[]>(sent?.lines ?? [])
  const [note, setNote] = useState(sent?.note ?? '')
  const [editing, setEditing] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const changed = JSON.stringify(lines) !== JSON.stringify(sent?.lines ?? []) || note.trim() !== (sent?.note ?? '')
  const unmarked = unmarkedDates(lines, dates).length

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
      const kept = await myApi.send({ lines, ...(note.trim() && { note: note.trim() }) })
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
          אפשר לשלוח עד {dayTitle(round.deadline)} (כולל), ולשנות ולשלוח שוב עד אז. יום שלא סימנת הוא יום שלא תשובץ בו.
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
          onClick={() => setLines(fillUnmarked(lines, dates, 'available'))}
          disabled={!unmarked}
        >
          זמין בכל הימים שלא סימנתי
        </Button>
      </Group>
      <Stack gap="xs" component="ul" p={0} m={0} style={{ listStyle: 'none' }} aria-label="הימים">
        {dates.map((date) => {
          const day = linesOn(lines, date)
          const state = cellState(day)
          const title = dayTitle(date)
          return (
            <Card key={date} withBorder padding="sm" component="li" aria-label={title}>
              <Group justify="space-between" wrap="nowrap" align="flex-start">
                <div>
                  <Text fw={700}>{title}</Text>
                  <Text size="sm" c={day.length ? undefined : 'dimmed'}>
                    {dayText(day)}
                  </Text>
                </div>
              </Group>
              <Group gap={6} mt="xs" grow>
                {TYPES.map((type) => (
                  <Button
                    key={type}
                    size="md"
                    px={4}
                    variant={state === type ? 'filled' : 'default'}
                    color={type === 'unavailable' ? 'red' : type === 'preferred' ? 'teal' : 'green'}
                    aria-pressed={state === type}
                    aria-label={`${typeNames[type]}, ${title}`}
                    onClick={() => setLines(wholeDay(lines, date, state === type ? null : type))}
                  >
                    {cellMarks[type]} {typeNames[type]}
                  </Button>
                ))}
                <Button
                  size="md"
                  px={4}
                  variant={state === 'hours' ? 'filled' : 'default'}
                  color="yellow"
                  aria-pressed={state === 'hours'}
                  aria-expanded={editing === date}
                  aria-label={`שעות, ${title}`}
                  onClick={() => setEditing(editing === date ? null : date)}
                >
                  {cellMarks.hours} שעות
                </Button>
              </Group>
              {editing === date && (
                <div style={{ marginTop: 'var(--mantine-spacing-xs)' }}>
                  <DayEditor
                    title={title}
                    date={date}
                    lines={day}
                    onChange={(changedDay) => setLines(withDay(lines, date, changedDay))}
                    onClose={() => setEditing(null)}
                  />
                </div>
              )}
            </Card>
          )
        })}
      </Stack>
      <Textarea
        label="הערה למנהל (לא חובה)"
        value={note}
        onChange={(e) => setNote(e.currentTarget.value)}
        maxLength={500}
        rows={3}
      />
      {unmarked > 0 && <Text size="sm">{daysText(unmarked)} לא סומנו. בהם לא תשובץ.</Text>}
      {failure && <Alert color="red">{failure}</Alert>}
      <Button size="md" onClick={() => void send()} loading={sending} disabled={Boolean(sent) && !changed}>
        {sent ? 'שלח שוב' : 'שלח למנהל'}
      </Button>
    </Stack>
  )
}
