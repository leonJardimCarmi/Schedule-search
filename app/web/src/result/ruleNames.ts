// The soft rules in Hebrew (A4). The contract gives each rule a name and an
// English description; the app shows its own words by the name, and the
// description only for a rule it does not know yet (CONTRACT.md, schedules).
// What each rule counts: DECISIONS D30–D38 and D49.

export const ruleNames: Record<string, string> = {
  'below-min': 'אנשים שחסרים מתחת למינימום',
  'below-wanted': 'אנשים שחסרים מתחת לרצוי',
  double: 'כפולות',
  'below-min-shifts': 'משמרות שחסרות לעובד עד המינימום שלו',
  'not-preferred': 'שיבוצים שהעובד לא ביקש',
  'consecutive-nights': 'לילה מיד אחרי לילה',
  fairness: 'חוסר שוויון במספר המשמרות',
  'fewer-trips': 'ימים מחוץ לאורך ההגעה הרצוי',
}

/** The rule's name in Hebrew, or the contract's description for a new rule. */
export function ruleName(rule: { name: string; description: string }): string {
  return ruleNames[rule.name] ?? rule.description
}

/** Whether the app has its own words for this rule. */
export function isKnownRule(name: string): boolean {
  return name in ruleNames
}
