import { Group, Loader, Text } from '@mantine/core'
import type { ScheduleSearchResult } from '@schedule-search/shared'
import type { ReactNode } from 'react'
import { LoadError } from './LoadError.tsx'
import { useOpenedResult } from './openedResult.ts'

interface Props {
  children: (result: ScheduleSearchResult, fileName: string) => ReactNode
}

/** A page's content when a valid file is open; otherwise "loading" or why
 *  the file could not be read. Every page that shows the result uses it. */
export function RequireResult({ children }: Props) {
  const { opened } = useOpenedResult()
  if (opened === null) {
    return (
      <Group>
        <Loader size="sm" />
        <Text>טוען את הדוגמה…</Text>
      </Group>
    )
  }
  if (!opened.check.ok) return <LoadError fileName={opened.fileName} problem={opened.check.problem} />
  return children(opened.check.result, opened.fileName)
}
