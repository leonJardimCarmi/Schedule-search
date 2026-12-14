import { Badge, Button, Card, Group, NumberInput, Stack, Table, Text, TextInput } from '@mantine/core'
import { useDraft } from '../../problem/draftContext.ts'
import {
  RULE_DEFAULTS,
  rulesProblems,
  setRule,
  setWeight,
  WEIGHT_DEFAULTS,
  type CountRule,
} from '../../problem/rules.ts'
import { shiftProblems } from '../../problem/template.ts'
import { ruleNames } from '../../result/ruleNames.ts'

/** The words of each rule (A4): what it is, and its unit */
const ruleTexts: Record<CountRule, { label: string; description: string; unit: string }> = {
  minRestHours: { label: 'מנוחה בין רצפי עבודה', description: 'קשיח: לפחות כך שעות בין סוף רצף לתחילת הבא (D15)', unit: 'שעות' },
  maxConsecutiveDays: { label: 'ימי עבודה ברצף, לכל היותר', description: 'קשיח, לפי יום ההתחלה של המשמרת (D13)', unit: 'ימים' },
  blockGapMinutes: { label: 'פער שעדיין נחשב רצף', description: 'משמרות שהפער ביניהן עד כך דקות הן רצף אחד (D14)', unit: 'דקות' },
  doubleAboveHours: { label: 'רצף ארוך מזה הוא כפולה', description: 'כפולה מותרת רק כשהעובד אישר אותה בזמינות (D16)', unit: 'שעות' },
  maxDoubleHours: { label: 'כפולה, לכל היותר', description: 'קשיח: גם כפולה מאושרת לא ארוכה מזה (D16)', unit: 'שעות' },
  nightMinHours: { label: 'שעות בחלון הלילה שהופכות משמרת ללילה', description: 'לכלל "לילה מיד אחרי לילה" (D17)', unit: 'שעות' },
  tripMinDays: { label: 'הגעה, לפחות', description: 'לכלל "ימים מחוץ לאורך ההגעה הרצוי" (D49)', unit: 'ימים' },
  tripMaxDays: { label: 'הגעה, לכל היותר', description: 'משאלה: "ימי עבודה ברצף" גובר עליה (D49)', unit: 'ימים' },
}

const hardRules: CountRule[] = ['minRestHours', 'maxConsecutiveDays', 'blockGapMinutes', 'doubleAboveHours', 'maxDoubleHours']
const softSettings: CountRule[] = ['nightMinHours', 'tripMinDays', 'tripMaxDays']

/** The rules and the weights (4.5, A18). An empty field is the engine's
 *  default, and is left out of the file. */
export function RulesTab() {
  const { draft, change } = useDraft()
  const problems = rulesProblems(draft)
  const number = (v: string | number) => (typeof v === 'number' ? v : undefined)

  function ruleRow(key: CountRule) {
    const text = ruleTexts[key]
    const fallback = RULE_DEFAULTS[key]
    const value = draft.rules?.[key]
    return (
      <Table.Tr key={key}>
        <Table.Td>
          <Text>{text.label}</Text>
          <Text size="xs" c="dimmed">
            {text.description}
          </Text>
        </Table.Td>
        <Table.Td w={170}>
          <NumberInput
            aria-label={text.label}
            value={value ?? ''}
            onChange={(v) => change((d) => setRule(d, key, number(v)))}
            placeholder={fallback === null ? 'בלי גבול' : `${fallback} (ברירת מחדל)`}
            min={key === 'maxConsecutiveDays' || key.startsWith('trip') ? 1 : 0}
            allowDecimal={false}
            allowNegative={false}
            error={problems[key]}
            rightSection={<Text size="xs" c="dimmed">{text.unit}</Text>}
            rightSectionWidth={48}
          />
        </Table.Td>
      </Table.Tr>
    )
  }

  const night = draft.rules?.nightWindow
  const [nightStart, nightEnd] = (night ?? RULE_DEFAULTS.nightWindow).split('-')
  const nightError = night !== undefined ? shiftProblems({ time: night, min: 0, wanted: 0 }).time : undefined
  const setNight = (time: string) => change((d) => setRule(d, 'nightWindow', time))
  const anySet = draft.rules !== undefined || draft.weights !== undefined

  return (
    <Stack>
      <Card withBorder>
        <Stack gap="xs">
          <Text fw={700}>חוקים קשיחים</Text>
          <Text size="sm" c="dimmed">
            סידור לא עובר עליהם אף פעם. שדה ריק הוא ברירת המחדל של המנוע.
          </Text>
          <Table>
            <Table.Tbody>{hardRules.map(ruleRow)}</Table.Tbody>
          </Table>
        </Stack>
      </Card>

      <Card withBorder>
        <Stack gap="xs">
          <Text fw={700}>הגדרות לכללים הרכים</Text>
          <Table>
            <Table.Tbody>
              <Table.Tr>
                <Table.Td>
                  <Text>חלון הלילה</Text>
                  <Text size="xs" c="dimmed">
                    השעות שנחשבות לילה (D17). ברירת המחדל {RULE_DEFAULTS.nightWindow}
                  </Text>
                </Table.Td>
                <Table.Td w={170}>
                  {/* On a narrow screen the end goes under the start (7.6) */}
                  <Group gap={4}>
                    <TextInput
                      type="time"
                      aria-label="חלון הלילה, מ־"
                      value={nightStart}
                      onChange={(e) => setNight(`${e.currentTarget.value}-${nightEnd}`)}
                      error={nightError}
                    />
                    <TextInput
                      type="time"
                      aria-label="חלון הלילה, עד"
                      value={nightEnd}
                      onChange={(e) => setNight(`${nightStart}-${e.currentTarget.value}`)}
                    />
                  </Group>
                </Table.Td>
              </Table.Tr>
              {softSettings.map(ruleRow)}
            </Table.Tbody>
          </Table>
        </Stack>
      </Card>

      <Card withBorder>
        <Stack gap="xs">
          <Text fw={700}>משקלים</Text>
          <Text size="sm" c="dimmed">
            כמה כל כלל רך שווה בציון: משקל גבוה יותר חשוב יותר, ו־0 מכבה את הכלל. משמרות מתחת למינימום נספרות לפני כל
            השאר, בכל משקל (D29).
          </Text>
          <Table>
            <Table.Tbody>
              {Object.entries(WEIGHT_DEFAULTS).map(([name, fallback]) => (
                <Table.Tr key={name}>
                  <Table.Td>
                    <Group gap="xs">
                      <Text>{ruleNames[name] ?? name}</Text>
                      {name === 'below-min' && <Badge size="xs">נספר ראשון</Badge>}
                      {(draft.weights?.[name] ?? fallback) === 0 && (
                        <Badge size="xs" color="gray">
                          כבוי
                        </Badge>
                      )}
                    </Group>
                    <Text size="xs" c="dimmed" dir="ltr" ta="start">
                      {name}
                    </Text>
                  </Table.Td>
                  <Table.Td w={170}>
                    <NumberInput
                      aria-label={`משקל, ${ruleNames[name] ?? name}`}
                      value={draft.weights?.[name] ?? ''}
                      onChange={(v) => change((d) => setWeight(d, name, number(v)))}
                      placeholder={`${fallback} (ברירת מחדל)`}
                      min={0}
                      max={1_000_000}
                      allowDecimal={false}
                      allowNegative={false}
                    />
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Stack>
      </Card>

      {anySet && (
        <Group>
          <Button
            variant="subtle"
            color="gray"
            onClick={() =>
              change((d) => {
                const { rules: _rules, weights: _weights, ...rest } = d
                return rest
              })
            }
          >
            הכול לברירות המחדל
          </Button>
        </Group>
      )}
    </Stack>
  )
}
