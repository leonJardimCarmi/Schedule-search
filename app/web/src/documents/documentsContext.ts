// The store of the business's documents, and what went wrong in saving them,
// shared by every part of the app that keeps a document (step 6.4).
import type { DocumentKind } from '@schedule-search/shared'
import { createContext, useContext } from 'react'
import { serverStore, type DocumentStore } from './store.ts'

/** Why a document is not saved: someone else saved it, or the server could not be reached */
export type SaveProblem = 'conflict' | 'unsaved'

export interface Documents {
  store: DocumentStore
  problems: Partial<Record<DocumentKind, { problem: SaveProblem; reload: () => void }>>
  report(kind: DocumentKind, problem: { problem: SaveProblem; reload: () => void } | null): void
}

/** Where the documents are kept: the server, unless a test gives another store */
export const StoreContext = createContext<DocumentStore>(serverStore)

export const DocumentsContext = createContext<Documents | null>(null)

export function useDocuments(): Documents {
  const documents = useContext(DocumentsContext)
  if (!documents) throw new Error('useDocuments outside BusinessData')
  return documents
}
