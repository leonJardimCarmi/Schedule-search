// The rules and weights of the problem being built (4.5, A18). A field left
// out of the file takes the engine's default; a field that is set wins.
//
// The defaults are the engine's (include/Rules.h and makeScoreModel in
// src/solver/Score.cpp), copied here so the tab can show them. The contract
// does not give them yet (a request for the engine's conversation, A19):
// when it does, this copy goes away.
import type { input } from '@schedule-search/shared'
import type { Draft } from './draft.ts'

export type Rules = input.Rules
export type RuleKey = keyof Rules
/** The rules that are a number (all but the night window) */
export type CountRule = Exclude<RuleKey, 'nightWindow'>

/** null: no default, the rule is not enforced until it is set */
export const RULE_DEFAULTS: Record<CountRule, number | null> & { nightWindow: string } = {
  minRestHours: 10,
  blockGapMinutes: 0,
  doubleAboveHours: 10,
  maxDoubleHours: 16,
  maxConsecutiveDays: null,
  nightWindow: '22:00-06:00',
  nightMinHours: 2,
  tripMinDays: 3,
  tripMaxDays: 7,
}

/** The soft rules, in the engine's order, with their default weights (D28). 0 is off. */
export const WEIGHT_DEFAULTS: Record<string, number> = {
  'below-min': 1,
  'below-wanted': 10,
  double: 5,
  'below-min-shifts': 5,
  'not-preferred': 1,
  'consecutive-nights': 3,
  fairness: 1,
  'fewer-trips': 0,
}

/** Sets a rule, or (undefined) leaves it to the engine's default. No empty "rules" is left. */
export function setRule<K extends RuleKey>(draft: Draft, key: K, value: Rules[K] | undefined): Draft {
  const { [key]: _old, ...others } = draft.rules ?? {}
  const rules: Rules = value === undefined ? others : { ...others, [key]: value }
  return withObject(draft, 'rules', rules)
}

/** Sets a weight, or (undefined) leaves it to the engine's default. No empty "weights" is left. */
export function setWeight(draft: Draft, name: string, value: number | undefined): Draft {
  const { [name]: _old, ...others } = draft.weights ?? {}
  return withObject(draft, 'weights', value === undefined ? others : { ...others, [name]: value })
}

function withObject(draft: Draft, field: 'rules' | 'weights', value: object): Draft {
  const { [field]: _old, ...rest } = draft
  return Object.keys(value).length > 0 ? { ...rest, [field]: value } : rest
}

/** The value in force: the one set, or the default */
export function ruleInForce(draft: Draft, key: CountRule): number | null {
  return draft.rules?.[key] ?? RULE_DEFAULTS[key]
}

/** A wish that the hard rule overrides: a warning, not an error (the engine warns too, D49) */
export const TRIP_LONGER_THAN_DAYS = 'ארוך מהמקסימום של ימים ברצף, שגובר'

/** What does not fit together, by field, in the tab's words (A4) */
export function rulesProblems(draft: Draft): Partial<Record<RuleKey, string>> {
  const problems: Partial<Record<RuleKey, string>> = {}
  const get = (key: CountRule) => ruleInForce(draft, key)
  if (get('maxDoubleHours')! < get('doubleAboveHours')!) {
    problems.maxDoubleHours = 'קצר מהגבול שבו רצף נחשב כפולה'
  }
  if (get('tripMinDays')! > get('tripMaxDays')!) problems.tripMaxDays = 'קצר מהמינימום'
  // As the engine (D49): a trip the file asks for that is longer than the
  // days in a row, which win. The defaults do not warn.
  const maxDays = get('maxConsecutiveDays')
  const asked = [draft.rules?.tripMinDays, draft.rules?.tripMaxDays].filter((v) => v !== undefined)
  if (maxDays !== null && asked.some((days) => days > maxDays)) {
    problems.tripMaxDays ??= TRIP_LONGER_THAN_DAYS
  }
  return problems
}
