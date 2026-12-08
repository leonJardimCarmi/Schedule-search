// The result in use, as the business's account keeps it (step 6.4, the
// user's choice: only the one in use, with the schedule chosen in it).
import { checkResult, type ScheduleSearchResult } from '@schedule-search/shared'

export interface InUse {
  fileName: string
  result: ScheduleSearchResult
  /** The rank the manager chose; null: none yet, so the best (A11) */
  chosenRank: number | null
}

/** The saved value, if it is a result in use; the result is checked against the contract (A8) */
export function asInUse(value: unknown): InUse | null {
  if (typeof value !== 'object' || value === null) return null
  const { fileName, result, chosenRank } = value as Partial<InUse>
  if (typeof fileName !== 'string') return null
  const check = checkResult(result)
  if (!check.ok) return null
  // A choice that cannot be read is no choice: the best one, and the result stays (A11)
  const rank = Number.isInteger(chosenRank) && (chosenRank as number) >= 1 ? (chosenRank as number) : null
  return { fileName, result: check.result, chosenRank: rank }
}
