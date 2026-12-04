import { useEffect, useState, type ReactNode } from 'react'
import { newDraft, type Draft } from './draft.ts'
import { DraftContext } from './draftContext.ts'
import { readDraft, saveDraft, type StoredDraft } from './draftStorage.ts'

/** Holds the problem being built for the whole app, and saves every change
 *  in the browser, so it is there after a refresh or the next day (A18). */
export function DraftProvider({ children }: { children: ReactNode }) {
  const [stored, setStored] = useState<StoredDraft>(() => readDraft() ?? { draft: newDraft(new Date()), fileName: null })

  useEffect(() => saveDraft(stored), [stored])

  const value = {
    draft: stored.draft,
    fileName: stored.fileName,
    change: (update: (draft: Draft) => Draft) => setStored((current) => ({ ...current, draft: update(current.draft) })),
    replace: (draft: Draft, fileName: string | null) => setStored({ draft, fileName }),
    reset: () => setStored({ draft: newDraft(new Date()), fileName: null }),
  }
  return <DraftContext.Provider value={value}>{children}</DraftContext.Provider>
}
