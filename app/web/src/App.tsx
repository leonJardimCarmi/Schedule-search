import { Button, Container, FileButton, Group, Loader, Stack, Text, Title } from '@mantine/core'
import { readResult, type ResultCheck } from '@schedule-search/shared'
import { useEffect, useState } from 'react'
import { BUILT_IN_NAME, loadBuiltInExample } from './load/builtInExample.ts'
import { LoadError } from './load/LoadError.tsx'
import { ResultSummary } from './result/ResultSummary.tsx'
import { ScheduleView } from './result/ScheduleView.tsx'

/** A file that was read, and what the check found in it. */
interface Opened {
  fileName: string
  check: ResultCheck
}

export default function App() {
  // null until the first file is ready
  const [opened, setOpened] = useState<Opened | null>(null)

  // On the first render: open the built-in example (A7)
  useEffect(() => {
    let cancelled = false
    loadBuiltInExample().then((check) => {
      if (!cancelled) setOpened({ fileName: BUILT_IN_NAME, check })
    })
    return () => {
      cancelled = true
    }
  }, [])

  async function openFile(file: File | null) {
    if (!file) return
    // The file is read here in the browser; it is not sent anywhere
    setOpened({ fileName: file.name, check: readResult(await file.text()) })
  }

  return (
    <Container size="xl" py="xl">
      <Stack>
        <Group justify="space-between">
          <Title order={1}>סידור משמרות</Title>
          <FileButton
            onChange={openFile}
            accept="application/json,.json"
            inputProps={{ 'aria-label': 'קובץ תוצאה' }}
          >
            {(props) => (
              <Button variant="default" {...props}>
                פתח קובץ תוצאה
              </Button>
            )}
          </FileButton>
        </Group>

        {opened === null ? (
          <Group>
            <Loader size="sm" />
            <Text>טוען את הדוגמה…</Text>
          </Group>
        ) : opened.check.ok ? (
          <>
            <ResultSummary fileName={opened.fileName} result={opened.check.result} />
            <ScheduleView result={opened.check.result} />
          </>
        ) : (
          <LoadError fileName={opened.fileName} problem={opened.check.problem} />
        )}
      </Stack>
    </Container>
  )
}
