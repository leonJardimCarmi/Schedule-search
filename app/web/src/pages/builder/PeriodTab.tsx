import { Card, Group, Stack, Text, TextInput } from '@mantine/core'
import { periodDays } from '../../problem/draft.ts'
import { useDraft } from '../../problem/draftContext.ts'
import { formatDate } from '../../result/format.ts'

/** The period the schedule is for: its first and last day (A18) */
export function PeriodTab() {
  const { draft, change } = useDraft()
  const { start, end } = draft.period
  const days = periodDays(draft.period)
  const setPeriod = (part: 'start' | 'end', value: string) =>
    change((d) => ({ ...d, period: { ...d.period, [part]: value } }))

  return (
    <Card withBorder>
      <Stack>
        <Group>
          <TextInput type="date" label="היום הראשון" value={start} onChange={(e) => setPeriod('start', e.currentTarget.value)} />
          <TextInput
            type="date"
            label="היום האחרון"
            value={end}
            onChange={(e) => setPeriod('end', e.currentTarget.value)}
            error={start && end && days === 0 ? 'היום האחרון לפני הראשון' : undefined}
          />
        </Group>
        {days > 0 && (
          <Text>
            {formatDate(start)} – {formatDate(end)} · {days === 1 ? 'יום אחד' : `${days} ימים`}
          </Text>
        )}
      </Stack>
    </Card>
  )
}
