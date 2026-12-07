import { Stack, Text, Title } from '@mantine/core'
import { useOpenedResult } from '../load/openedResult.ts'
import { RequireResult } from '../load/RequireResult.tsx'
import { ScheduleList } from '../result/ScheduleList.tsx'

/** Every schedule in the file, to compare them and pick one (A10). */
export function SchedulesPage() {
  const { chosenRank, chosenByManager } = useOpenedResult()
  return (
    <RequireResult>
      {(result) => (
        <Stack>
          <Title order={2}>סידורים</Title>
          {result.manual ? (
            <Text>
              בקובץ הזה יש סידור ידני שנבדק (בעמוד הראשי), ולא סידורים של המנוע. סידורים של המנוע מגיעים מחיפוש ב"בניית
              סידור".
            </Text>
          ) : (
            <ScheduleList result={result} chosenRank={chosenByManager ? chosenRank : undefined} />
          )}
        </Stack>
      )}
    </RequireResult>
  )
}
