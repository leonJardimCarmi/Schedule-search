// The words of the check (5.4, A4): a violation of the hand-made schedule in
// Hebrew, by its kind and rule; the engine's English "why" stays as the detail
// (CONTRACT.md, "manual").
import type { Manual } from '@schedule-search/shared'

export type Violation = Manual['violations'][number]

/** The hard rules (D47), in Hebrew */
const hardRuleNames: Record<string, string> = {
  'no-overlap': 'עובד בשתי משמרות באותו זמן',
  'min-rest': 'מנוחה קצרה מדי בין רצפי עבודה',
  'double-needs-approval': 'כפולה בלי אישור בזמינות, או ארוכה מדי',
  'max-shifts': 'יותר משמרות מהמקסימום שלו',
  'max-consecutive-days': 'יותר מדי ימי עבודה ברצף',
}

/** "לא זמין לכל המשמרת", "מנוחה קצרה מדי בין רצפי עבודה" */
export function violationText(v: Violation): string {
  switch (v.kind) {
    case 'availability':
      return 'לא זמין לכל המשמרת'
    case 'role':
      return 'אין לו את התפקיד של המשמרת'
    case 'rule':
      return hardRuleNames[v.rule ?? ''] ?? `עובר על החוק ${v.rule}`
  }
}
