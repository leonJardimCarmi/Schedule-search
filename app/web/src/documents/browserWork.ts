// Work kept in the browser before accounts (A18, A21; until step 6.4): moved
// to the business's account once, if the manager wants (the user's choice),
// and then removed from the browser in any case, so that whoever signs in
// next on this computer, to another business, never finds it.
import type { HandMade } from '../manual/handMade.ts'
import { readHandMade } from '../manual/handMadeStorage.ts'
import { readDraft, type StoredDraft } from '../problem/draftStorage.ts'
import type { WeekTemplate } from '../problem/template.ts'
import { readTemplate } from '../problem/templateStorage.ts'

/** Everything the app ever kept in the browser starts with this */
const PREFIX = 'schedule-search:'

export interface BrowserWork {
  draft: StoredDraft | null
  template: WeekTemplate | null
  handMade: HandMade | null
}

/** What can be read of it; what cannot be trusted is left out (and removed with the rest) */
export function readBrowserWork(): BrowserWork {
  return { draft: readDraft(), template: readTemplate(), handMade: readHandMade() }
}

/** Removes all of it, also what could not be read, and the old choices (schedule-search:chosen:*) */
export function clearBrowserWork(): void {
  try {
    const keys = Array.from({ length: window.localStorage.length }, (_, i) => window.localStorage.key(i))
    for (const key of keys) if (key?.startsWith(PREFIX)) window.localStorage.removeItem(key)
  } catch {
    // Storage that cannot be reached holds nothing to remove
  }
}

/** Whether anything of the app is in the browser at all */
export function hasBrowserWork(): boolean {
  try {
    return Array.from({ length: window.localStorage.length }, (_, i) => window.localStorage.key(i)).some((key) =>
      key?.startsWith(PREFIX),
    )
  } catch {
    return false
  }
}
