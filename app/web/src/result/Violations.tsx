import { Alert, List, Text } from '@mantine/core'
import type { Manual } from '@schedule-search/shared'
import { violationText } from '../manual/violationText.ts'

/** The violations of a hand-made schedule, in Hebrew, each with the engine's
 *  detail (5.4, 5.6): in the tab "עריכה" and on the main page. */
export function Violations({ manual, names }: { manual: Manual; names: Map<number, string> }) {
  const { violations } = manual
  if (violations.length === 0) {
    return <Text c="green.8">✓ הסידור עומד בכל החוקים הקשיחים, בזמינות ובתפקידים.</Text>
  }
  return (
    <Alert color="red" title={violations.length === 1 ? 'הפרה אחת' : `${violations.length} הפרות`}>
      <List size="sm" spacing={4}>
        {violations.map((v, i) => (
          <List.Item key={i}>
            <Text size="sm">
              <bdi>{names.get(v.employee) ?? `#${v.employee}`}</bdi> ב־<bdi>{v.shift}</bdi>: {violationText(v)}
            </Text>
            {v.why && (
              <Text size="xs" c="dimmed" dir="ltr" ta="start">
                {v.why}
              </Text>
            )}
          </List.Item>
        ))}
      </List>
      <Text size="xs" mt="xs">
        הסידור לא נחסם (D18): הוא נשמר ומוצג, עם ✗ ליד כל שיבוץ כזה.
      </Text>
    </Alert>
  )
}
