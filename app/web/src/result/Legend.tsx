import { Badge, Group, Text } from '@mantine/core'

interface Props {
  /** A schedule other than the best: also explain the changes (step 2.4) */
  showChanges?: boolean
  /** A hand-made schedule: also explain ✗, an assignment that breaks a rule (5.6) */
  showBreaks?: boolean
}

/** What the marks in the table mean, as the console's first line (D42). */
export function Legend({ showChanges = false, showBreaks = false }: Props) {
  return (
    <Group gap="lg" aria-label="מקרא">
      <Text size="sm" c="green.8" fw={600}>
        שם ★ <Text span c="dimmed" fw={400} size="sm">ביקש את המשמרת</Text>
      </Text>
      <Group gap={6}>
        <Badge size="xs" variant="light" color="gray">
          כפולה
        </Badge>
        <Text size="sm" c="dimmed">חלק מכפולה</Text>
      </Group>
      <Group gap={6}>
        <Badge size="sm" color="yellow" c="dark">
          חסרים
        </Badge>
        <Text size="sm" c="dimmed">פחות מהרצוי</Text>
      </Group>
      <Group gap={6}>
        <Badge size="sm" color="red">
          מתחת למינימום
        </Badge>
        <Text size="sm" c="dimmed">משמרת שאי אפשר לאייש עד המינימום</Text>
      </Group>
      {showBreaks && (
        <Text size="sm" c="red.8" fw={600}>
          שם ✗ <Text span c="dimmed" fw={400} size="sm">עובר על חוק (ראו ההפרות)</Text>
        </Text>
      )}
      {showChanges && (
        <Group gap={6}>
          <Badge size="xs" variant="light" color="blue">
            נכנס
          </Badge>
          <Text size="sm" c="dimmed">לא נמצא במשמרת הזו בסידור 1 (התא צבוע)</Text>
        </Group>
      )}
    </Group>
  )
}
