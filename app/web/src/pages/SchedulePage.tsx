import { Alert, Anchor, Badge, Button, Group, Stack, Text, Title } from '@mantine/core'
import type { Schedule } from '@schedule-search/shared'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useOpenedResult } from '../load/openedResult.ts'
import { fromSchedule } from '../manual/handMade.ts'
import { useHandMade } from '../manual/handMadeContext.ts'
import { RequireResult } from '../load/RequireResult.tsx'
import { ChangesFromBest } from '../result/ChangesFromBest.tsx'
import { ScheduleView } from '../result/ScheduleView.tsx'
import { ScoreBreakdown } from '../result/ScoreBreakdown.tsx'
import { Shortages } from '../result/Shortages.tsx'

/** One schedule, in full (A10): /schedules/3 is the schedule with rank 3.
 *  "Use this schedule" chooses it for the main page (A11), and goes there.
 *  "Edit this schedule" makes it the hand-made schedule (A21). */
export function SchedulePage() {
  const { rank } = useParams()
  const { opened, chosenRank, chosenByManager, choose } = useOpenedResult()
  const { handMade, replace } = useHandMade()
  const [confirmEdit, setConfirmEdit] = useState(false)
  const navigate = useNavigate()
  // The hand-made schedule starts as this one, and is changed in "בניית סידור" (A21)
  function edit(schedule: Schedule) {
    replace(fromSchedule(schedule, opened?.fileName ?? 'התוצאה'))
    navigate('/build/edit')
  }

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
                  <Group gap="xs">
                    {confirmEdit ? (
                      <>
                        <Text size="sm">להחליף את הסידור הידני שכבר יש?</Text>
                        <Button color="red" onClick={() => edit(schedule)}>
                          כן, להחליף
                        </Button>
                        <Button variant="subtle" onClick={() => setConfirmEdit(false)}>
                          ביטול
                        </Button>
                      </>
                    ) : (
                      <Button variant="default" onClick={() => (handMade ? setConfirmEdit(true) : edit(schedule))}>
                        ערוך את הסידור הזה
                      </Button>
                    )}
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
