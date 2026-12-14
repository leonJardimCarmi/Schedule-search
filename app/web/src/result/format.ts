// Display choices that belong to the app, not the contract (CONTRACT.md,
// "What an app computes itself"): dates and statuses in Hebrew.
import type { Run, WeekSummary } from '@schedule-search/shared'

const dateFormat = new Intl.DateTimeFormat('he-IL', {
  day: 'numeric',
  month: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})

export const dayNames = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת']

/** "2026-12-06" → "ראשון": the day of the week, read as UTC like formatDate */
export function dayName(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  return dayNames[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]
}

/** "2026-12-02" → "2.12.2026". The contract's dates are calendar days, so
 *  they are read as UTC: no time zone can move them to another day. */
export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  return dateFormat.format(new Date(Date.UTC(year, month - 1, day)))
}

/** "2026-12-06" → "6.12", for a table's header and a week's tab */
export function formatDayMonth(isoDate: string): string {
  const [, month, day] = isoDate.split('-').map(Number)
  return `${day}.${month}`
}

export const statusText: Record<Run['status'], string> = {
  found: 'נמצא סידור',
  noSchedule: 'אין סידור אפשרי',
  limitReached: 'החיפוש נעצר לפני שנמצא סידור',
  checked: 'סידור ידני שנבדק',
  inputError: 'יש שגיאות בקלט',
}

/** "17 משמרות · 13 מלאות · 4 מתחת לרצוי": a part that is 0 is left out, as
 *  in the console */
export function weekLine({ shifts, full, belowWanted, belowMin }: WeekSummary): string {
  const parts = [`${shifts} משמרות`, `${full} מלאות`]
  if (belowWanted > 0) parts.push(`${belowWanted} מתחת לרצוי`)
  if (belowMin > 0) parts.push(`${belowMin} מתחת למינימום`)
  return parts.join(' · ')
}

/** A moment in the user's own clock: "14.12 15:30" */
export function formatMoment(iso: string): string {
  const at = new Date(iso)
  const two = (n: number) => String(n).padStart(2, '0')
  return `${at.getDate()}.${at.getMonth() + 1} ${two(at.getHours())}:${two(at.getMinutes())}`
}

/** Minutes as hours: 6240 → "104", 5670 → "94:30". The console drops the
 *  minutes (94 h); a manager who pays by the hour needs them. */
export function formatHours(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest === 0 ? String(hours) : `${hours}:${String(rest).padStart(2, '0')}`
}

/** A score in words: "בינוני 4 · רך 585". Lower is better, medium first (D29). */
export function scoreText({ medium, soft }: { medium: number; soft: number }): string {
  return `בינוני ${medium} · רך ${soft}`
}

/** How a schedule's score compares with the best one: "+12" (soft), or the
 *  medium difference first when that is not equal. The console prints the
 *  soft difference only when the medium parts are equal (D29); then the
 *  medium part decides, so the app says so instead of saying nothing. */
export function versusBest(
  score: { medium: number; soft: number },
  best: { medium: number; soft: number },
): string {
  if (score.medium !== best.medium) return `בינוני +${score.medium - best.medium}`
  return `+${score.soft - best.soft}`
}

/** "שיבוץ אחד", "3 שיבוצים": Hebrew says "one" after the noun */
export function assignmentsText(count: number): string {
  return count === 1 ? 'שיבוץ אחד' : `${count} שיבוצים`
}

/** "משמרת אחת", "3 משמרות" */
export function shiftsText(count: number): string {
  return count === 1 ? 'משמרת אחת' : `${count} משמרות`
}

/** "in": "ב־3 שיבוצים" before a number (with a maqaf), "בשיבוץ אחד" before a word */
export function inText(text: string): string {
  return /^\d/.test(text) ? `ב־${text}` : `ב${text}`
}
