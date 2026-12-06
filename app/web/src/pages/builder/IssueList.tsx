import { Anchor, Group, List, Text, ThemeIcon } from '@mantine/core'
import { Link } from 'react-router'
import { tabLabels, type Issue } from '../../problem/checkDraft.ts'

/** The issues of the problem, errors first, each with a link to its tab
 *  (and to its field, when the tab has it: BuildLayout puts the focus there) */
export function IssueList({ issues }: { issues: Issue[] }) {
  const sorted = [...issues].sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1))
  return (
    <List spacing={6} listStyleType="none">
      {sorted.map((issue, i) => (
        <List.Item key={i}>
          <Group gap="xs" wrap="nowrap" align="flex-start">
            <ThemeIcon size="sm" color={issue.severity === 'error' ? 'red' : 'orange'} variant="light" aria-hidden>
              {issue.severity === 'error' ? '✗' : '!'}
            </ThemeIcon>
            <Text size="sm">
              {issue.severity === 'error' ? 'שגיאה' : 'אזהרה'}: {issue.text} ·{' '}
              <Anchor component={Link} to={`/build/${issue.tab}`} state={issue.field ? { focus: issue.field } : undefined} size="sm">
                לתיקון ב"{tabLabels[issue.tab]}"
              </Anchor>
            </Text>
          </Group>
        </List.Item>
      ))}
    </List>
  )
}
