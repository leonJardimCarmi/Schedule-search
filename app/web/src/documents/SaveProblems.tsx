import { Alert, Button, Group, Text } from '@mantine/core'
import type { DocumentKind } from '@schedule-search/shared'
import { useDocuments } from './documentsContext.ts'

// Each name twice: in Hebrew the ה drops after ב ("בסידור", not "בהסידור")
const NAMES: Record<DocumentKind, { the: string; in: string }> = {
  draft: { the: 'הבעיה', in: 'בבעיה' },
  template: { the: 'השבוע הרגיל', in: 'בשבוע הרגיל' },
  handMade: { the: 'הסידור הידני', in: 'בסידור הידני' },
  inUse: { the: 'הסידור שבשימוש', in: 'בסידור שבשימוש' },
}

/** What was not saved in the account, and why (step 6.4); on every page, under the header */
export function SaveProblems() {
  const { problems } = useDocuments()
  const entries = Object.entries(problems) as [DocumentKind, NonNullable<(typeof problems)[DocumentKind]>][]
  if (entries.length === 0) return null
  return (
    <>
      {entries.map(([kind, { problem, reload }]) => (
        <Alert key={kind} color={problem === 'conflict' ? 'orange' : 'red'} mb="md" role="alert">
          <Group justify="space-between">
            <Text size="sm">
              {problem === 'conflict'
                ? `מישהו אחר שמר שינוי ${NAMES[kind].in} בזמן שעבדת. השינוי האחרון שלך לא נשמר.`
                : `${NAMES[kind].the}: לא נשמר, אין חיבור לשרת. יישמר שוב עם השינוי הבא.`}
            </Text>
            {problem === 'conflict' && (
              <Button size="xs" variant="default" onClick={reload}>
                טען את הגרסה השמורה
              </Button>
            )}
          </Group>
        </Alert>
      ))}
    </>
  )
}
