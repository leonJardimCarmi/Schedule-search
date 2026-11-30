import { Anchor, List, Stack, Text, Title } from '@mantine/core'
import { Link } from 'react-router'
import { RequireResult } from '../load/RequireResult.tsx'

/** Every schedule in the file, to compare them and pick one (A10). A plain
 *  list for now; the comparison comes in step 2.2. */
export function SchedulesPage() {
  return (
    <RequireResult>
      {(result) => (
        <Stack>
          <Title order={2}>סידורים</Title>
          {result.schedules.length === 0 ? (
            <Text>אין סידורים בקובץ הזה.</Text>
          ) : (
            <List>
              {result.schedules.map((schedule) => (
                <List.Item key={schedule.rank}>
                  <Anchor component={Link} to={`/schedules/${schedule.rank}`}>
                    סידור {schedule.rank}
                  </Anchor>
                </List.Item>
              ))}
            </List>
          )}
        </Stack>
      )}
    </RequireResult>
  )
}
