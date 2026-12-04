// The problem being built, shared by the tabs of "בניית סידור" (A18).
import { createContext, useContext } from 'react'
import type { Draft } from './draft.ts'

export interface DraftValue {
  draft: Draft
  /** The file it was opened from, if any */
  fileName: string | null
  /** A change to the problem: gets the current one, returns the new one */
  change: (update: (draft: Draft) => Draft) => void
  /** Another problem instead, such as one opened from a file */
  replace: (draft: Draft, fileName: string | null) => void
  /** A new, empty problem */
  reset: () => void
}

export const DraftContext = createContext<DraftValue | null>(null)

export function useDraft(): DraftValue {
  const value = useContext(DraftContext)
  if (!value) throw new Error('useDraft must be used inside DraftProvider')
  return value
}
