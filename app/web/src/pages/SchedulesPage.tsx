import { Stack, Title } from '@mantine/core'
import { RequireResult } from '../load/RequireResult.tsx'
import { ScheduleList } from '../result/ScheduleList.tsx'

/** Every schedule in the file, to compare them and pick one (A10). */
export function SchedulesPage() {
  return (
    <RequireResult>
      {(result) => (
        <Stack>
          <Title order={2}>סידורים</Title>
          <ScheduleList result={result} />
        </Stack>
      )}
    </RequireResult>
  )
}
