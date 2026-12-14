import { Alert, Badge, Button, FileButton, Group, Stack, Tabs, Text, Title } from '@mantine/core'
import { useEffect, useMemo, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router'
import { draftIssues, tabLabels, type IssueTab } from '../../problem/checkDraft.ts'
import { useDraft } from '../../problem/draftContext.ts'
import { downloadProblem, problemFileName, readProblemFile, type OpenedProblem } from '../../problem/problemFile.ts'
import { SchemaErrorList } from '../../problem/SchemaErrorList.tsx'

/** The tabs of "בניית סידור", each its own address (/build/period, ...), so
 *  a link or a refresh opens the same tab (A18). */
const buildTabs = [
  ...(Object.entries(tabLabels) as [IssueTab, string][]).map(([path, label]) => ({ path, label })),
  { path: 'run', label: 'חיפוש' },
  { path: 'edit', label: 'עריכה' },
]

/** "בניית סידור" (stage 4): the problem being built, in tabs, with opening,
 *  saving and starting over above them. */
export function BuildLayout() {
  const { draft, fileName, replace, reset } = useDraft()
  const navigate = useNavigate()
  const location = useLocation()
  const tab = location.pathname.split('/')[2] ?? buildTabs[0].path
  // On a narrow screen the open tab may be out of the row (a link to fix a field opens one): it is brought in
  useEffect(() => {
    const open = document.querySelector('[role="tab"][aria-selected="true"]')
    open?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [tab])
  const [openError, setOpenError] = useState<{ name: string; problem: Exclude<OpenedProblem, { ok: true }> } | null>(
    null,
  )
  const [confirmNew, setConfirmNew] = useState(false)

  // The errors of each tab, on the tab itself (4.6, A20)
  const errorsByTab = useMemo(() => {
    const counts: Partial<Record<string, number>> = {}
    for (const issue of draftIssues(draft)) if (issue.severity === 'error') counts[issue.tab] = (counts[issue.tab] ?? 0) + 1
    return counts
  }, [draft])

  // A link from the check (IssueList) may name a field: the focus goes there
  useEffect(() => {
    const focus = (location.state as { focus?: string } | null)?.focus
    if (!focus) return
    const field = document.querySelector<HTMLElement>(`[aria-label="${CSS.escape(focus)}"]`)
    field?.focus()
    field?.scrollIntoView({ block: 'center' })
  }, [location])

  async function openFile(file: File | null) {
    if (!file) return
    const opened = await readProblemFile(await file.text())
    if (opened.ok) {
      replace(opened.draft, file.name)
      setOpenError(null)
    } else {
      setOpenError({ name: file.name, problem: opened })
    }
  }

  return (
    <Stack>
      <Group justify="space-between" align="flex-end">
        <div>
          <Title order={2}>בניית סידור</Title>
          {fileName && (
            <Text size="sm" c="dimmed">
              נפתח מ־<bdi>{fileName}</bdi>
            </Text>
          )}
        </div>
        <Group gap="xs">
          <FileButton onChange={openFile} accept="application/json,.json" inputProps={{ 'aria-label': 'קובץ בעיה' }}>
            {(props) => (
              <Button variant="default" {...props}>
                פתח קובץ בעיה
              </Button>
            )}
          </FileButton>
          <Button variant="default" onClick={() => downloadProblem(draft, problemFileName(draft, fileName))}>
            שמור כקובץ
          </Button>
          {confirmNew ? (
            <Group gap={4}>
              <Text size="sm">למחוק את הבעיה הנוכחית?</Text>
              <Button
                color="red"
                onClick={() => {
                  reset()
                  setConfirmNew(false)
                  setOpenError(null)
                }}
              >
                כן, בעיה חדשה
              </Button>
              <Button variant="subtle" onClick={() => setConfirmNew(false)}>
                ביטול
              </Button>
            </Group>
          ) : (
            <Button variant="default" onClick={() => setConfirmNew(true)}>
              בעיה חדשה
            </Button>
          )}
        </Group>
      </Group>

      {openError && (
        <Alert color="red" title={`לא נפתח: ${openError.name}`}>
          {openError.problem.kind === 'notJson' ? (
            <Text>הקובץ הוא לא JSON תקין.</Text>
          ) : (
            <>
              <Text>זה לא קובץ בעיה לפי החוזה (problem.schema.json). אלה המקומות:</Text>
              <SchemaErrorList errors={openError.problem.errors} />
            </>
          )}
        </Alert>
      )}

      <Tabs value={tab} onChange={(value) => value && navigate(`/build/${value}`)}>
        {/* One row that scrolls sideways on a narrow screen (7.6), and not lines of tabs */}
        <Tabs.List style={{ flexWrap: 'nowrap', overflowX: 'auto', overflowY: 'hidden' }}>
          {buildTabs.map((t) => (
            <Tabs.Tab
              key={t.path}
              value={t.path}
              style={{ flexShrink: 0, whiteSpace: 'nowrap' }}
              rightSection={
                errorsByTab[t.path] ? (
                  <Badge size="xs" color="red" circle aria-label={errorsByTab[t.path] === 1 ? 'שגיאה אחת' : `${errorsByTab[t.path]} שגיאות`}>
                    {errorsByTab[t.path]}
                  </Badge>
                ) : undefined
              }
            >
              {t.label}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        <Tabs.Panel value={tab} pt="md">
          <Outlet />
        </Tabs.Panel>
      </Tabs>
    </Stack>
  )
}
