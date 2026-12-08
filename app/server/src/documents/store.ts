// A business's documents in the database (A22, step 6.4). Every query names
// the business, which comes from the session: there is no way to ask for
// another business's document.
import type { DocumentKind } from '@schedule-search/shared'
import type { DatabaseSync } from 'node:sqlite'

export interface Stored {
  content: unknown
  version: number
  updatedAt: string
}

export type Saved = { ok: true; version: number } | { ok: false; currentVersion: number }

export function readDocument(db: DatabaseSync, businessId: number, kind: DocumentKind): Stored | null {
  const row = db
    .prepare('SELECT content, version, updated_at FROM business_documents WHERE business_id = ? AND kind = ?')
    .get(businessId, kind)
  if (!row) return null
  return { content: JSON.parse(String(row.content)), version: Number(row.version), updatedAt: String(row.updated_at) }
}

function currentVersion(db: DatabaseSync, businessId: number, kind: DocumentKind): number {
  return readDocument(db, businessId, kind)?.version ?? 0
}

/**
 * Saves a document made from `version` (0: there was none). One statement
 * both checks the version and writes, so two saves at once cannot both pass.
 */
export function saveDocument(
  db: DatabaseSync,
  businessId: number,
  kind: DocumentKind,
  content: unknown,
  version: number,
  personId: number,
  now: Date,
): Saved {
  const text = JSON.stringify(content)
  const at = now.toISOString()
  const changes =
    version === 0
      ? db
          .prepare(
            `INSERT INTO business_documents (business_id, kind, content, version, updated_at, updated_by)
             VALUES (?, ?, ?, 1, ?, ?) ON CONFLICT DO NOTHING`,
          )
          .run(businessId, kind, text, at, personId).changes
      : db
          .prepare(
            `UPDATE business_documents SET content = ?, version = version + 1, updated_at = ?, updated_by = ?
             WHERE business_id = ? AND kind = ? AND version = ?`,
          )
          .run(text, at, personId, businessId, kind, version).changes
  return Number(changes) === 1
    ? { ok: true, version: version + 1 }
    : { ok: false, currentVersion: currentVersion(db, businessId, kind) }
}

/** Deletes a document made from `version`, under the same rule as saving */
export function deleteDocument(db: DatabaseSync, businessId: number, kind: DocumentKind, version: number): Saved {
  const { changes } = db
    .prepare('DELETE FROM business_documents WHERE business_id = ? AND kind = ? AND version = ?')
    .run(businessId, kind, version)
  return Number(changes) === 1
    ? { ok: true, version: 0 }
    : { ok: false, currentVersion: currentVersion(db, businessId, kind) }
}
