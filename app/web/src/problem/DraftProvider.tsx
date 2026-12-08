import { useState, type ReactNode } from 'react'
import { newDraft, type Draft } from './draft.ts'
import { DraftContext } from './draftContext.ts'
import type { StoredDraft } from './draftStorage.ts'

interface Props {
  /** The business's problem, as saved (null: none yet) */
  stored: StoredDraft | null
  /** Saves a change in the business's account (documents/, step 6.4) */
  save: (next: (current: StoredDraft | null) => StoredDraft | null) => void
  children: ReactNode
}

/** Holds the problem being built for the whole app (A18). Every change is
 *  saved in the business's account, so it is there after a refresh, the
 *  next day, and for the other managers. */
export function DraftProvider({ stored, save, children }: Props) {
  // Until something is changed, a new problem is shown and nothing is saved
  const [fresh] = useState<StoredDraft>(() => ({ draft: newDraft(new Date()), fileName: null }))
  const current = stored ?? fresh

  const value = {
    draft: current.draft,
    fileName: current.fileName,
    change: (update: (draft: Draft) => Draft) =>
      save((now) => {
        const base = now ?? fresh
        return { ...base, draft: update(base.draft) }
      }),
    replace: (draft: Draft, fileName: string | null) => save(() => ({ draft, fileName })),
    reset: () => save(() => ({ draft: newDraft(new Date()), fileName: null })),
  }
  return <DraftContext.Provider value={value}>{children}</DraftContext.Provider>
}
