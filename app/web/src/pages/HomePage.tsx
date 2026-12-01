import { Anchor, Group, Stack, Text, Title } from '@mantine/core'
import { Link } from 'react-router'
import { useOpenedResult } from '../load/openedResult.ts'
import { RequireResult } from '../load/RequireResult.tsx'
import { ResultSummary } from '../result/ResultSummary.tsx'
import { ScheduleView } from '../result/ScheduleView.tsx'
import { Shortages } from '../result/Shortages.tsx'

/** The main page: the schedule chosen for use (A10, A11), the best one
 *  until the manager chooses another on its page. */
export function HomePage() {
  const { chosenRank, chosenByManager } = useOpenedResult()
  return (
    <RequireResult>
      {(result) => {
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
