import { Alert, Button, Card, FileButton, Group, List, Loader, NumberInput, Stack, Text, Title } from '@mantine/core'
import type { ScheduleSearchResult } from '@schedule-search/shared'
import { useState } from 'react'
import { useOpenedResult } from '../load/openedResult.ts'
import { RunOutcomeView } from '../run/RunOutcomeView.tsx'
import { RunProgress } from '../run/RunProgress.tsx'
import { apiErrorText } from '../run/runText.ts'
import { useRun } from '../run/useRun.ts'

/** The engine's default (60 seconds), and the most the server allows (A15) */
const DEFAULT_TIME_LIMIT = 60
const MAX_TIME_LIMIT = 3600

interface ProblemFile {
  name: string
  data: unknown
}

/** "בניית סידור" (3.4): a problem file goes to the server, the search is
 *  shown while it runs, and its result opens in the app's pages. */
export function RunPage() {
  const { showResult } = useOpenedResult()
  const [problem, setProblem] = useState<ProblemFile | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [timeLimit, setTimeLimit] = useState<number>(DEFAULT_TIME_LIMIT)
  // The problem and the limit of the search this page started (the server
  // does not keep the file's name)
  const [started, setStarted] = useState<{ name: string; timeLimit: number } | null>(null)

  const { state, start, stop, again, openOutcome } = useRun((result: ScheduleSearchResult) =>
    showResult(resultName(started?.name), result),
  )

  async function chooseFile(file: File | null) {
    if (!file) return
    // Read here in the browser; it goes to the server only with "start"
    try {
      setProblem({ name: file.name, data: JSON.parse(await file.text()) })
      setFileError(null)
    } catch {
      setProblem(null)
      setFileError(`${file.name}: הקובץ הוא לא JSON תקין`)
    }
  }

  function startSearch() {
    if (!problem) return
    setStarted({ name: problem.name, timeLimit })
    void start(problem.data, timeLimit)
  }

  const { phase, events, stopRequested, outcome, error } = state
  const running = phase === 'running'

  return (
    <Stack>
      <Title order={2}>בניית סידור</Title>

      {error && (
        <Alert color="red" title="לא הצליח">
          <Text>{apiErrorText(error)}</Text>
          {error.body?.errors && (
            <List size="sm" mt="xs">
              {error.body.errors.map((e, i) => (
                <List.Item key={i}>
                  <Text size="sm" dir="ltr" ta="start">
                    {e.path}: {e.message}
                  </Text>
                </List.Item>
              ))}
            </List>
          )}
        </Alert>
      )}

      {phase === 'checking' && (
        <Group>
          <Loader size="sm" />
          <Text>בודק אם יש חיפוש שרץ…</Text>
        </Group>
      )}

      {(phase === 'idle' || phase === 'starting') && (
        <Card withBorder>
          <Stack>
            <Text>
              המנוע יחפש את הסידורים הטובים ביותר לקובץ בעיה (JSON לפי problem.schema.json, כמו הקבצים בתיקייה
              data).
            </Text>
            <Group align="center">
              <FileButton
                onChange={chooseFile}
                accept="application/json,.json"
                inputProps={{ 'aria-label': 'קובץ בעיה' }}
              >
                {(props) => (
                  <Button variant="default" {...props}>
                    בחר קובץ בעיה
                  </Button>
                )}
              </FileButton>
              {problem && (
                <Text>
                  <bdi>{problem.name}</bdi>
                </Text>
              )}
            </Group>
            {fileError && (
              <Text c="red" role="alert">
                {fileError}
              </Text>
            )}
            <NumberInput
              label="מגבלת זמן (שניות)"
              description="אחריה החיפוש נעצר, עם הסידור הטוב ביותר שנמצא עד אז"
              value={timeLimit}
              onChange={(value) => setTimeLimit(typeof value === 'number' ? value : DEFAULT_TIME_LIMIT)}
              min={1}
              max={MAX_TIME_LIMIT}
              clampBehavior="strict"
              allowDecimal={false}
              w={260}
            />
            <Group>
              <Button onClick={startSearch} disabled={!problem} loading={phase === 'starting'}>
                התחל חיפוש
              </Button>
            </Group>
          </Stack>
        </Card>
      )}

      {(running || phase === 'finished') && (
        <>
          <RunProgress
            events={events}
            running={running}
            stopRequested={stopRequested}
            timeLimit={started?.timeLimit ?? null}
          />
          {running && (
            <Group>
              <Button color="red" variant="light" onClick={() => void stop()} disabled={stopRequested}>
                עצור
              </Button>
              <Text size="sm" c="dimmed">
                החיפוש ייעצר עם הסידור הטוב ביותר שנמצא עד עכשיו
              </Text>
            </Group>
          )}
          {phase === 'finished' && outcome && (
            <>
              <RunOutcomeView outcome={outcome} onOpen={openOutcome} />
              <Group>
                <Button variant="default" onClick={again}>
                  חיפוש חדש
                </Button>
              </Group>
            </>
          )}
        </>
      )}
    </Stack>
  )
}

/** The name the result gets in the header: the problem's file, and when */
function resultName(problemName: string | undefined): string {
  const time = new Date().toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })
  return `${problemName ?? 'חיפוש'} · ${time}`
}
