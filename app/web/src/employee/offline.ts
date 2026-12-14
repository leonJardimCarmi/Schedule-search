// The employee's shifts, kept on the phone for a time with no connection (A25,
// step 7.5, the user's choice): only the last ones they saw, and who they
// are, never anything of the managers'. Out of "schedule-search:", which the
// move to the account clears (6.4c). Signing out deletes them, and so does a
// session the server ended.
import type { Me, MyShifts } from '@schedule-search/shared'

const KEY = 'schedule-search-offline:my-shifts'

export interface OfflineShifts {
  me: Me
  shifts: MyShifts
  /** When they were seen (ISO) */
  savedAt: string
}

export function keepForOffline(me: Me, shifts: MyShifts, now = new Date()): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ me, shifts, savedAt: now.toISOString() }))
  } catch {
    // A phone that keeps nothing (private browsing): no shifts without a connection
  }
}

/** The kept shifts, if any and of an employee; anything else is ignored */
export function offlineShifts(): OfflineShifts | null {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<OfflineShifts> | null
    if (
      value?.me?.role === 'employee' &&
      typeof value.me.person?.displayName === 'string' &&
      Array.isArray(value.shifts?.shifts) &&
      typeof value.savedAt === 'string'
    ) {
      return value as OfflineShifts
    }
  } catch {
    // Broken, or not to be read: as if none
  }
  return null
}

export function forgetOffline(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nothing kept to delete
  }
}
