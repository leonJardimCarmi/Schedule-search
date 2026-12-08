// The problem being built: in the business's account since step 6.4
// (documents/), and before that in the browser (A18), from where it can be
// moved to the account once (6.4c). What cannot be read is ignored rather
// than trusted.
import { isDraftShaped, type Draft } from './draft.ts'

const KEY = 'schedule-search:draft'

export interface StoredDraft {
  draft: Draft
  /** The file it was opened from, if any: names the result in the header */
  fileName: string | null
}

export function readDraft(): StoredDraft | null {
  try {
    const text = window.localStorage.getItem(KEY)
    if (text === null) return null
    return asStoredDraft(JSON.parse(text))
  } catch {
    return null
  }
}

/** The problem and its file name, if the value has their shape */
export function asStoredDraft(value: unknown): StoredDraft | null {
  if (typeof value !== 'object' || value === null) return null
  const { draft, fileName } = value as Partial<StoredDraft>
  if (!isDraftShaped(draft)) return null
  return { draft, fileName: typeof fileName === 'string' ? fileName : null }
}

export function saveDraft(stored: StoredDraft): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(stored))
  } catch {
    // Not saved: the work stays until the page is closed, and "save as file" still works
  }
}
