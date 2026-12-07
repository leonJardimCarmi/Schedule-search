import { describe, expect, it } from 'vitest'
import week from '../../../../contract/examples/example_week.result.json'
import type { Draft } from './draft.ts'
import { ruleInForce, rulesProblems, setRule, setWeight, WEIGHT_DEFAULTS } from './rules.ts'

const draft: Draft = { period: { start: '2026-12-01', end: '2026-12-31' }, employees: [], shifts: [] }

describe('the rules and weights of the problem', () => {
  it('the default weights are the engine own: the same rules, in the same order, as in a result it wrote', () => {
    // The week example has no "weights", so every weight in its result is a default
    const fromEngine = week.schedules[0].rules.map((rule) => [rule.name, rule.weight])
    expect(Object.entries(WEIGHT_DEFAULTS)).toEqual(fromEngine)
  })

  it('a rule that is set, then left to the default again: no empty "rules" is left (strict)', () => {
    const set = setRule(draft, 'minRestHours', 12)
    expect(set.rules).toEqual({ minRestHours: 12 })
    expect(ruleInForce(set, 'minRestHours')).toBe(12)
    expect(setRule(set, 'minRestHours', undefined)).toStrictEqual(draft)
    expect(ruleInForce(draft, 'minRestHours')).toBe(10)
  })

  it('a weight of 0 is kept (it turns the rule off), and a cleared one is left out', () => {
    const off = setWeight(draft, 'fairness', 0)
    expect(off.weights).toEqual({ fairness: 0 })
    expect(setWeight(off, 'fairness', undefined)).toStrictEqual(draft)
  })

  it('what does not fit together', () => {
    expect(rulesProblems(draft)).toEqual({})
    expect(rulesProblems(setRule(draft, 'maxDoubleHours', 8))).toEqual({
      maxDoubleHours: 'קצר מהגבול שבו רצף נחשב כפולה',
    })
    expect(rulesProblems(setRule(draft, 'tripMaxDays', 2))).toEqual({ tripMaxDays: 'קצר מהמינימום' })
    // A trip of 7 days asked for, longer than a limit of 5 days in a row, which wins
    const fiveDays = setRule(draft, 'maxConsecutiveDays', 5)
    expect(rulesProblems(setRule(fiveDays, 'tripMaxDays', 7))).toEqual({
      tripMaxDays: 'ארוך מהמקסימום של ימים ברצף, שגובר',
    })
    // The default trip (7) does not warn, as in the engine (D49)
    expect(rulesProblems(fiveDays)).toEqual({})
  })
})
