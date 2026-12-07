// The marks of a person in the hand-made schedule, from the last check:
// preferred, part of a double, breaks a rule (A21). As the engine wrote them;
// the app does not work them out (D41).
import type { Manual } from '@schedule-search/shared'

/** The marks of the last check, by shift and employee: as the engine wrote them */
export type Marks = Map<string, { preferred: boolean; double: boolean; breaksRule: boolean }>
export const markKey = (shift: string, employee: number) => `${shift}|${employee}`

export function marksOf(manual: Manual | undefined): Marks {
  const marks: Marks = new Map()
  for (const shift of manual?.shifts ?? []) {
    for (const p of shift.staff) {
      marks.set(markKey(shift.shift, p.employee), {
        preferred: p.preferred,
        double: p.double,
        breaksRule: p.breaksRule === true,
      })
    }
  }
  return marks
}
