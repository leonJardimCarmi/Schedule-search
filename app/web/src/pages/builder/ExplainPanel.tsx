import { Alert, Card, Group, List, Loader, Select, Stack, Text } from '@mantine/core'
import type { Explanation } from '@schedule-search/shared'
import type { HandMade } from '../../manual/handMade.ts'
import { useExplain, type Question } from '../../manual/useExplain.ts'
import { hardRuleName } from '../../manual/violationText.ts'
import type { Draft } from '../../problem/draft.ts'
import { dayName, formatDayMonth } from '../../result/format.ts'
import { apiErrorText } from '../../run/runText.ts'

interface Props {
  draft: Draft
  handMade: HandMade
  question: Partial<Question>
  onQuestion: (question: Partial<Question>) => void
  names: Map<number, string>
}

/** "למה לא?" (5.5, A21): could this employee also work this shift, in the
 *  schedule on the screen, and if not, why. A click on a name in the list
 *  chooses the employee, and "?" in a shift chooses the shift. */
export function ExplainPanel({ draft, handMade, question, onQuestion, names }: Props) {
  const full = question.employee !== undefined && question.shift !== undefined ? (question as Question) : null
  const answer = useExplain(draft, handMade, full)
  return (
    <Card withBorder>
      <Stack gap="xs">
        <Text fw={700}>למה לא?</Text>
        <Group align="flex-end">
          <Select
            label="עובד"
            placeholder="בחר עובד"
            searchable
            value={question.employee === undefined ? null : String(question.employee)}
            onChange={(v) => onQuestion({ ...question, employee: v === null ? undefined : Number(v) })}
            data={draft.employees.map((e) => ({ value: String(e.id), label: names.get(e.id)! }))}
            w={200}
          />
          <Select
            label="משמרת"
            placeholder="בחר משמרת"
            searchable
            value={question.shift ?? null}
            onChange={(v) => onQuestion({ ...question, shift: v ?? undefined })}
            data={draft.shifts.map((s) => ({
              value: s.id,
              label: `${s.id} · ${dayName(s.date)} ${formatDayMonth(s.date)} ${s.time}`,
            }))}
            w={300}
          />
        </Group>
        {!answer && (
          <Text size="sm" c="dimmed">
            בוחרים עובד ומשמרת (או לוחצים על שם ברשימה ועל ? במשמרת), והמנוע עונה לפי הסידור שעל המסך.
          </Text>
        )}
        {answer?.state === 'asking' && (
          <Group gap={6}>
            <Loader size="xs" />
            <Text size="sm">המנוע בודק…</Text>
          </Group>
        )}
        {answer?.state === 'failed' && (
          <Alert color="red" title="אין תשובה">
            {apiErrorText(answer.error)}
          </Alert>
        )}
        {answer?.state === 'answered' && <AnswerView explanation={answer.explanation} names={names} />}
      </Stack>
    </Card>
  )
}

/** The engine's answer in Hebrew: every check on its own, so all the reasons show at once (D47) */
function AnswerView({ explanation: e, names }: { explanation: Explanation; names: Map<number, string> }) {
  const who = names.get(e.employee) ?? `עובד ${e.employee}`
  const reasons = [
    e.availability === 'no' && { text: 'לא זמין לכל המשמרת' },
    !e.roleOk && { text: 'אין לו את התפקיד של המשמרת' },
    ...e.rules.filter((r) => r.whyNot).map((r) => ({ text: hardRuleName(r.name), why: r.whyNot })),
  ].filter((r): r is { text: string; why?: string } => Boolean(r))

  return (
    <Alert
      color={e.canWork ? 'green' : 'orange'}
      title={e.canWork ? `✓ ${who} יכול לעבוד ב־${e.shift}` : `✗ ${who} לא יכול לעבוד ב־${e.shift}`}
    >
      <Stack gap={4}>
        {e.alreadyWorks && <Text size="sm">הוא כבר עובד בה בסידור הזה (החוקים נבדקו כאילו לא).</Text>}
        {e.availability === 'preferred' && <Text size="sm">★ הוא ביקש את המשמרת.</Text>}
        {reasons.length > 0 && (
          <List size="sm" spacing={4}>
            {reasons.map((r, i) => (
              <List.Item key={i}>
                {r.text}
                {r.why && (
                  <Text size="xs" c="dimmed" dir="ltr" ta="start">
                    {r.why}
                  </Text>
                )}
              </List.Item>
            ))}
          </List>
        )}
        <Text size="sm" c="dimmed">
          במשמרת עכשיו: {e.staff.length === 0 ? 'אף אחד' : e.staff.map((id) => names.get(id) ?? `#${id}`).join(', ')}
        </Text>
      </Stack>
    </Alert>
  )
}
