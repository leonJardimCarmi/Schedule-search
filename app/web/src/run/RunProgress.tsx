import { Badge, Card, Group, Progress, SimpleGrid, Stack, Text } from '@mantine/core'
import type { ProgressEvent } from '@schedule-search/shared'
import { scoreText } from '../result/format.ts'
import { bestSoFar, doneText, formatNodes, formatSeconds } from './runText.ts'

interface Props {
  events: ProgressEvent[]
  running: boolean
  stopRequested: boolean
  /** Seconds, when this page started the search; then the time is also a bar */
  timeLimit: number | null
}

/** Where the search stands, from its progress events (A13): the best score
 *  so far, how many schedules got better, the nodes and the time. */
export function RunProgress({ events, running, stopRequested, timeLimit }: Props) {
  const last = events.at(-1)
  const start = events.find((e) => e.event === 'start')
  const done = events.find((e) => e.event === 'done')
  const best = bestSoFar(events)
  const improvements = events.filter((e) => e.event === 'improved').length
  const nodes = last && 'nodes' in last ? last.nodes : 0
  const ms = last && 'ms' in last ? last.ms : 0

  return (
    <Card withBorder>
      <Stack gap="sm">
        <Group justify="space-between">
          <Text fw={700}>החיפוש</Text>
          <Badge color={running ? 'blue' : 'green'}>{running ? (stopRequested ? 'עוצר…' : 'מחפש…') : 'הסתיים'}</Badge>
        </Group>
        {start && start.event === 'start' && (
          <Text size="sm" c="dimmed">
            {start.employees} עובדים · {start.shifts} משמרות
          </Text>
        )}
        <SimpleGrid cols={{ base: 2, sm: 4 }}>
          <Figure label="הציון הטוב ביותר עד עכשיו" value={best ? scoreText(best) : 'עוד לא נמצא סידור'} />
          <Figure label="פעמים שנמצא סידור טוב יותר" value={String(improvements)} />
          <Figure label="צמתים שנבדקו" value={formatNodes(nodes)} />
          <Figure label="שניות" value={formatSeconds(ms)} />
        </SimpleGrid>
        {running && timeLimit !== null && (
          <Progress
            value={Math.min(100, ms / (timeLimit * 10))}
            aria-label={`הזמן: ${formatSeconds(ms)} מתוך ${timeLimit} שניות`}
          />
        )}
        {done && done.event === 'done' && <Text>{doneText(done)}</Text>}
      </Stack>
    </Card>
  )
}

/** A number under its label. The numbers need no dir="ltr": digits keep
 *  their order inside Hebrew text, and an LTR block would align the number
 *  to the left, away from its label (seen on the user's screen, 3.4). */
function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div role="group" aria-label={label}>
      <Text size="xs" c="dimmed">
        {label}
      </Text>
      <Text fw={700}>{value}</Text>
    </div>
  )
}
