import { Anchor, Stack, Text, Title } from '@mantine/core'
import { Link } from 'react-router'

/** An address that is not one of the app's pages. */
export function NotFoundPage() {
  return (
    <Stack>
      <Title order={2}>העמוד לא נמצא</Title>
      <Text>
        <Anchor component={Link} to="/">
          חזרה לסידור
        </Anchor>
      </Text>
    </Stack>
  )
}
