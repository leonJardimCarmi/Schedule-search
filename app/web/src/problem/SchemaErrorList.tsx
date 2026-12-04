import { List, Text } from '@mantine/core'
import type { SchemaError } from '@schedule-search/shared'

/** The places where a file does not match the contract, each with its path */
export function SchemaErrorList({ errors }: { errors: SchemaError[] }) {
  return (
    <List size="sm" mt="xs">
      {errors.map((e, i) => (
        <List.Item key={i}>
          <Text size="sm" dir="ltr" ta="start">
            {e.path}: {e.message}
          </Text>
        </List.Item>
      ))}
    </List>
  )
}
