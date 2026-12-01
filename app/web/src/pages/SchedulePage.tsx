import { Alert, Anchor, Badge, Button, Group, Stack, Title } from '@mantine/core'
import { Link, useNavigate, useParams } from 'react-router'
import { useOpenedResult } from '../load/openedResult.ts'
import { RequireResult } from '../load/RequireResult.tsx'
import { ChangesFromBest } from '../result/ChangesFromBest.tsx'
import { ScheduleView } from '../result/ScheduleView.tsx'
import { ScoreBreakdown } from '../result/ScoreBreakdown.tsx'
import { Shortages } from '../result/Shortages.tsx'

/** One schedule, in full (A10): /schedules/3 is the schedule with rank 3.
 *  "Use this schedule" chooses it for the main page (A11), and goes there. */
export function SchedulePage() {
  const { rank } = useParams()
  const { chosenRank, chosenByManager, choose } = useOpenedResult()
  const navigate = useNavigate()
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
                <Group justify="space-between">
                  <Title order={2}>סידור {schedule.rank}</Title>
                  {chosenByManager && schedule.rank === chosenRank ? (
                    <Badge size="lg" variant="light" color="green">
                      ✓ זה הסידור שבשימוש
                    </Badge>
                  ) : (
                    <Button
                      onClick={() => {
                        choose(schedule.rank)
                        navigate('/')
                      }}
                    >
                      השתמש בסידור הזה
                    </Button>
                  )}
                </Group>
                <ScoreBreakdown schedule={schedule} />
                <Shortages result={result} />
                {result.problem && <ChangesFromBest problem={result.problem} schedule={schedule} />}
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
