// Where a business's documents are kept (A22, step 6.4): the server, or, in
// the tests, memory. Both behave the same: a save names the version it was
// made from, and is refused (versionConflict) if someone saved in between.
import type { DocumentKind, DocumentSaved, StoredDocument } from '@schedule-search/shared'
import { ApiRequestError, request } from '../api/request.ts'

export interface Loaded {
  content: unknown
  version: number
}

export interface DocumentStore {
  /** The document, or null when nothing is saved */
  load(kind: DocumentKind): Promise<Loaded | null>
  /** Saves content made from `version` (0: new). Returns the new version. */
  save(kind: DocumentKind, content: unknown, version: number): Promise<number>
  /** Deletes the document read at `version` */
  remove(kind: DocumentKind, version: number): Promise<void>
  /** How long a change waits for the next one before it is saved */
  saveDelayMs: number
}

export function isConflict(error: unknown): boolean {
  return error instanceof ApiRequestError && error.body?.error === 'versionConflict'
}

export const serverStore: DocumentStore = {
  async load(kind) {
    try {
      const { content, version } = await request<StoredDocument>('GET', `/api/documents/${kind}`)
      return { content, version }
    } catch (error) {
      if (error instanceof ApiRequestError && error.body?.error === 'noDocument') return null
      throw error
    }
  },
  async save(kind, content, version) {
    return (await request<DocumentSaved>('PUT', `/api/documents/${kind}`, { content, version })).version
  },
  async remove(kind, version) {
    await request<null>('DELETE', `/api/documents/${kind}?version=${version}`)
  },
  saveDelayMs: 400,
}

const conflict = () => new ApiRequestError(409, { error: 'versionConflict', message: 'someone else saved this' })

/** A store in memory, for the tests: what it holds can be read and changed from outside */
export function memoryStore(initial: Partial<Record<DocumentKind, unknown>> = {}) {
  const documents = new Map<DocumentKind, Loaded>(
    Object.entries(initial).map(([kind, content]) => [kind as DocumentKind, { content, version: 1 }]),
  )
  const store: DocumentStore & {
    documents: Map<DocumentKind, Loaded>
    /** As if another manager saved */
    saveFromElsewhere(kind: DocumentKind, content: unknown): void
  } = {
    documents,
    async load(kind) {
      return structuredClone(documents.get(kind) ?? null)
    },
    async save(kind, content, version) {
      if ((documents.get(kind)?.version ?? 0) !== version) throw conflict()
      documents.set(kind, { content: structuredClone(content), version: version + 1 })
      return version + 1
    },
    async remove(kind, version) {
      if ((documents.get(kind)?.version ?? 0) !== version) throw conflict()
      documents.delete(kind)
    },
    saveFromElsewhere(kind, content) {
      documents.set(kind, { content, version: (documents.get(kind)?.version ?? 0) + 1 })
    },
    saveDelayMs: 0,
  }
  return store
}
