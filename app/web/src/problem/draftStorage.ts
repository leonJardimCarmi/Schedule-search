// The problem being built, kept in the browser (A18) until there are users
// and a database (stage 6), as the chosen schedule is (A11): every access in
// try/catch, and what cannot be read is ignored rather than trusted.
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
    const value: unknown = JSON.parse(text)
    if (typeof value !== 'object' || value === null) return null
    const { draft, fileName } = value as Partial<StoredDraft>
    if (!isDraftShaped(draft)) return null
    return { draft, fileName: typeof fileName === 'string' ? fileName : null }
  } catch {
    return null
  }
}

export function saveDraft(stored: StoredDraft): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(stored))
  } catch {
    // Not saved: the work stays until the page is closed, and "save as file" still works
  }
}
