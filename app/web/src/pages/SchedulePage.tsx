import { Alert, Anchor, Stack, Title } from '@mantine/core'
import { Link, useParams } from 'react-router'
import { RequireResult } from '../load/RequireResult.tsx'
import { ScheduleView } from '../result/ScheduleView.tsx'

/** One schedule, in full (A10): /schedules/3 is the schedule with rank 3.
 *  The score, the differences and "use this schedule" come in 2.3–2.5. */
export function SchedulePage() {
  const { rank } = useParams()
  return (
    <RequireResult>
      {(result) => {
        const schedule = result.schedules.find((s) => String(s.rank) === rank)
        return (
          <Stack>
            <Anchor component={Link} to="/schedules" size="sm">
              → כל הסידורים
            </Anchor>
            {schedule ? (
              <>
                <Title order={2}>סידור {schedule.rank}</Title>
                <ScheduleView result={result} schedule={schedule} />
              </>
            ) : (
              <Alert color="gray" title="אין סידור כזה">
                בקובץ הזה יש {result.schedules.length} סידורים.
              </Alert>
            )}
          </Stack>
        )
      }}
    </RequireResult>
  )
}
