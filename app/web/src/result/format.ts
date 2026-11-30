// Display choices that belong to the app, not the contract (CONTRACT.md,
// "What an app computes itself"): dates and statuses in Hebrew.
import type { Run } from '@schedule-search/shared'

const dateFormat = new Intl.DateTimeFormat('he-IL', {
  day: 'numeric',
  month: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})

/** "2026-12-02" → "2.12.2026". The contract's dates are calendar days, so
 *  they are read as UTC: no time zone can move them to another day. */
export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  return dateFormat.format(new Date(Date.UTC(year, month - 1, day)))
}

export const statusText: Record<Run['status'], string> = {
  found: 'נמצא סידור',
  noSchedule: 'אין סידור אפשרי',
  limitReached: 'החיפוש נעצר לפני שנמצא סידור',
  checked: 'סידור ידני שנבדק',
  inputError: 'יש שגיאות בקלט',
}
