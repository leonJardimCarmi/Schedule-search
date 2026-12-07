import { Anchor, Group, Stack, Text, Title } from '@mantine/core'
import type { Manual, ScheduleSearchResult } from '@schedule-search/shared'
import { Link } from 'react-router'
import { useOpenedResult } from '../load/openedResult.ts'
import { RequireResult } from '../load/RequireResult.tsx'
import { ResultSummary } from '../result/ResultSummary.tsx'
import { ScheduleView } from '../result/ScheduleView.tsx'
import { scoreText } from '../result/format.ts'
import { Shortages } from '../result/Shortages.tsx'
import { Violations } from '../result/Violations.tsx'

/** The main page: the schedule chosen for use (A10, A11), the best one
 *  until the manager chooses another on its page. */
export function HomePage() {
  const { chosenRank, chosenByManager } = useOpenedResult()
  return (
    <RequireResult>
      {(result) => {
        // A checked hand-made schedule (5.6): that is the schedule in use
        if (result.manual) return <ManualHome result={result} manual={result.manual} />
        const schedule = result.schedules.find((s) => s.rank === chosenRank)
        return (
          <Stack>
            <ResultSummary result={result} />
            <Shortages result={result} />
            {schedule && (
              <>
                <Group justify="space-between" align="baseline">
                  <Title order={2}>
                    סידור {schedule.rank}
                    {result.schedules.length > 1 && ` מתוך ${result.schedules.length}`}
                  </Title>
                  <Text size="sm" c="dimmed">
                    {chosenByManager ? 'נבחר לשימוש' : 'הטוב ביותר, עוד לא נבחר סידור'} ·{' '}
                    <Anchor component={Link} to="/schedules" size="sm">
                      {chosenByManager ? 'להחלפה' : 'לבחירה'}
                    </Anchor>
                  </Text>
                </Group>
                <ScheduleView result={result} schedule={schedule} />
              </>
            )}
          </Stack>
        )
      }}
    </RequireResult>
  )
}

/** The main page with a hand-made schedule (5.6, A21): it, its violations, and its score */
function ManualHome({ result, manual }: { result: ScheduleSearchResult; manual: Manual }) {
  const names = new Map((result.problem?.employees ?? []).map((e) => [e.id, e.name]))
  return (
    <Stack>
      <ResultSummary result={result} />
      <Group justify="space-between" align="baseline">
        <Title order={2}>הסידור הידני</Title>
        <Text size="sm" c="dimmed">
          נבדק מול החוקים · ציון {scoreText(manual.score)} ·{' '}
          <Anchor component={Link} to="/build/edit" size="sm">
            לעריכה
          </Anchor>
        </Text>
      </Group>
      <Violations manual={manual} names={names} />
      <Shortages result={result} />
      <ScheduleView result={result} schedule={manual} />
    </Stack>
  )
}
