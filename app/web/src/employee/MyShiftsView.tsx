import { Alert, Badge, Button, Card, Group, Stack, Text, Title } from '@mantine/core'
import type { MyShift, MyShifts } from '@schedule-search/shared'
import { useState } from 'react'
import { isoDate } from '../problem/draft.ts'
import { dayName, formatDayMonth, formatHours } from '../result/format.ts'
import { shiftsText } from './myAvailability.ts'

const range = (start: string, end: string) => `${formatDayMonth(start)}–${formatDayMonth(end)}`

/** "היום", "מחר", or nothing: next to the next shift */
function soon(date: string, today: string): string | null {
  if (date === today) return 'היום'
  const tomorrow = new Date(`${today}T12:00:00`)
  tomorrow.setDate(tomorrow.getDate() + 1)
  return date === isoDate(tomorrow) ? 'מחר' : null
}

/**
 * "המשמרות שלי" (A22, A25, step 7.4): the next shift at the top, the period's
 * numbers, and the shifts week by week, as the engine wrote them (D41). Weeks
 * that ended are folded, so the phone opens on what is coming.
 */
export function MyShiftsView({ mine }: { mine: MyShifts }) {
  const [showPast, setShowPast] = useState(false)
  // Today, read once when the page opens: a render is not a moment in time (React purity)
  const [today] = useState(() => isoDate(new Date()))
  if (!mine.schedule) return <Text>עוד אין סידור שבשימוש. כשהמנהל יבחר סידור, המשמרות שלך יופיעו כאן.</Text>
  const { period } = mine.schedule
  const next = mine.shifts.find((shift) => shift.date >= today)
  // The layout's weeks are whole weeks; the period may start or end inside one
  const weeks = (mine.summary?.weeks ?? []).map((week) => ({
    ...week,
    start: week.start < period.start ? period.start : week.start,
    end: week.end > period.end ? period.end : week.end,
  }))
  const past = weeks.filter((week) => week.end < today)
  const shown = showPast ? weeks : weeks.filter((week) => week.end >= today)

  return (
    <Stack>
      <Text size="sm" c="dimmed">
        הסידור לתקופה {formatDayMonth(period.start)} – {formatDayMonth(period.end)}
      </Text>
      {!mine.inProblem && (
        <Alert color="yellow">אינך מופיע/ה בסידור הזה. אם זו טעות, כדאי לבדוק עם המנהל את מספר העובד שלך.</Alert>
      )}
      {mine.inProblem && mine.shifts.length === 0 && <Text>אין לך משמרות בסידור הזה.</Text>}

      {mine.shifts.length > 0 &&
        (next ? (
          <Card withBorder padding="md" bg="var(--mantine-primary-color-light)" aria-label="המשמרת הבאה שלך">
            <Text size="sm">המשמרת הבאה שלך</Text>
            <Group gap="xs" mt={4}>
              <Text fw={700} size="lg">
                {dayName(next.date)} {formatDayMonth(next.date)}
              </Text>
              <Text size="lg" dir="ltr">
                {next.time}
              </Text>
              {soon(next.date, today) && <Badge>{soon(next.date, today)}</Badge>}
            </Group>
            <ShiftBadges shift={next} />
          </Card>
        ) : (
          <Text>אין לך עוד משמרות בתקופה הזו.</Text>
        ))}

      {mine.summary && (
        <Text aria-label="בתקופה">
          בתקופה: <b>{shiftsText(mine.summary.shifts)}</b> · <b>{formatHours(mine.summary.minutes)}</b> שעות
        </Text>
      )}

      {past.length > 0 && (
        <Group>
          <Button variant="subtle" size="xs" onClick={() => setShowPast(!showPast)}>
            {showPast
              ? 'הסתר את השבועות שעברו'
              : `הצג ${past.length === 1 ? 'שבוע אחד שעבר' : `${past.length} שבועות שעברו`}`}
          </Button>
        </Group>
      )}

      {shown.map((week) => {
        const title = range(week.start, week.end)
        const inWeek = mine.shifts.filter((shift) => shift.date >= week.start && shift.date <= week.end)
        return (
          <Stack key={week.start} gap="xs">
            <Title order={3} size="h5">
              {title} · {week.shifts === 0 ? 'אין משמרות' : shiftsText(week.shifts)}
            </Title>
            {inWeek.length > 0 && (
              <Stack gap="xs" component="ul" p={0} m={0} style={{ listStyle: 'none' }} aria-label={`השבוע ${title}`}>
                {inWeek.map((shift) => (
                  <Card key={shift.shift} withBorder padding="sm" component="li">
                    <Group justify="space-between" wrap="nowrap">
                      <Text fw={700}>
                        {dayName(shift.date)} {formatDayMonth(shift.date)}
                      </Text>
                      <Text dir="ltr">{shift.time}</Text>
                    </Group>
                    <ShiftBadges shift={shift} />
                  </Card>
                ))}
              </Stack>
            )}
          </Stack>
        )
      })}
    </Stack>
  )
}

function ShiftBadges({ shift }: { shift: MyShift }) {
  if (!shift.role && !shift.preferred && !shift.double) return null
  return (
    <Group gap="xs" mt={4}>
      {shift.role && <Badge variant="light">{shift.role}</Badge>}
      {shift.preferred && (
        <Badge color="green" variant="light">
          ★ ביקשת אותה
        </Badge>
      )}
      {shift.double && (
        <Badge color="orange" variant="light">
          כפולה
        </Badge>
      )}
    </Group>
  )
}
