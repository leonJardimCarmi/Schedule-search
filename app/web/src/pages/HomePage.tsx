import { Stack } from '@mantine/core'
import { RequireResult } from '../load/RequireResult.tsx'
import { ResultSummary } from '../result/ResultSummary.tsx'
import { ScheduleView } from '../result/ScheduleView.tsx'

/** The main page: the schedule chosen for use (A10). Until the manager
 *  chooses (step 2.5), that is the best one, schedules[0]. */
export function HomePage() {
  return (
    <RequireResult>
      {(result) => (
        <Stack>
          <ResultSummary result={result} />
          {result.schedules[0] && <ScheduleView result={result} schedule={result.schedules[0]} />}
        </Stack>
      )}
    </RequireResult>
  )
}
