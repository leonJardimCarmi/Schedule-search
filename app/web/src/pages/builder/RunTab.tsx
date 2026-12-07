import { Alert, Button, Card, Group, Loader, NumberInput, Stack, Text } from '@mantine/core'
import type { ScheduleSearchResult } from '@schedule-search/shared'
import { useState } from 'react'
import { useOpenedResult } from '../../load/openedResult.ts'
import { useDraft } from '../../problem/draftContext.ts'
import { SchemaErrorList } from '../../problem/SchemaErrorList.tsx'
import { useProblemCheck } from '../../problem/useProblemCheck.ts'
import { formatDate } from '../../result/format.ts'
import { RunOutcomeView } from '../../run/RunOutcomeView.tsx'
import { RunProgress } from '../../run/RunProgress.tsx'
import { apiErrorText } from '../../run/runText.ts'
import { useRun } from '../../run/useRun.ts'
import { IssueList } from './IssueList.tsx'

/** The engine's default (60 seconds), and the most the server allows (A15) */
const DEFAULT_TIME_LIMIT = 60
const MAX_TIME_LIMIT = 3600

/** The tab "חיפוש" of "בניית סידור" (3.4, A16, A18): the problem being
 *  built goes to the server, the search is shown while it runs, and its
 *  result opens in the app's pages. */
export function RunTab() {
  const { showResult } = useOpenedResult()
  const { draft, fileName } = useDraft()
  const [timeLimit, setTimeLimit] = useState<number>(DEFAULT_TIME_LIMIT)
  // The limit of the search this page started, for the time bar
  const [startedLimit, setStartedLimit] = useState<number | null>(null)

  const { state, start, stop, again, openOutcome } = useRun((result: ScheduleSearchResult) =>
    showResult(resultName(fileName ?? `${draft.period.start} – ${draft.period.end}`), result),
  )

  // The check before a search (4.6, A20): errors stop it, warnings do not
  const issues = useProblemCheck(draft)
  const errors = issues?.filter((i) => i.severity === 'error').length ?? 0

  function startSearch() {
    setStartedLimit(timeLimit)
    void start(draft, timeLimit)
  }

  const { phase, events, stopRequested, outcome, error } = state
  const running = phase === 'running'

  return (
    <Stack>
      {error && (
        <Alert color="red" title="לא הצליח">
          <Text>{apiErrorText(error)}</Text>
          {error.body?.errors && <SchemaErrorList errors={error.body.errors} />}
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
              {formatDate(draft.period.start)} – {formatDate(draft.period.end)} · {draft.employees.length} עובדים ·{' '}
              {draft.shifts.length} משמרות
            </Text>
            {issues === null ? (
              <Group gap="xs">
                <Loader size="xs" />
                <Text size="sm">בודק את הבעיה…</Text>
              </Group>
            ) : issues.length === 0 ? (
              <Text c="green.8">✓ הבעיה תקינה. אפשר לחפש.</Text>
            ) : (
              <>
                <Text fw={700}>
                  {errors > 0
                    ? `צריך לתקן ${errors === 1 ? 'שגיאה אחת' : `${errors} שגיאות`} לפני החיפוש`
                    : 'אפשר לחפש, אבל כדאי לבדוק:'}
                </Text>
                <IssueList issues={issues} />
              </>
            )}
            {errors > 0 && (
              <Text size="sm" c="dimmed">
                אפשר גם לפתוח קובץ בעיה מוכן (למשל data/cafe_december.json).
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
              <Button onClick={startSearch} disabled={issues === null || errors > 0} loading={phase === 'starting'}>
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
            timeLimit={startedLimit}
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
              {outcome.kind === 'result' && outcome.result.run.status === 'noSchedule' && (
                <Card withBorder>
                  <Stack gap="xs">
                    <Text>
                      המנוע בדק את כל האפשרויות, ואין סידור שעומד בכל החוקים הקשיחים. המנוע עוד לא מוסר למה (בקשה לשיחה
                      של המנוע), אז כדאי לבדוק את החוקים בלשונית "חוקים", ואת הזמינות.
                    </Text>
                    {issues && issues.length > 0 && (
                      <>
                        <Text fw={700}>בבעיה יש דברים שעשויים להסביר את זה:</Text>
                        <IssueList issues={issues} />
                      </>
                    )}
                  </Stack>
                </Card>
              )}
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

/** The name the result gets in the header: the problem's file (or its period), and when */
function resultName(problemName: string): string {
  const time = new Date().toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })
  return `${problemName} · ${time}`
}
