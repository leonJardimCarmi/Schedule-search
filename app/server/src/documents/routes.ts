// A business's documents (A22, step 6.4). The messages are in shared/src/api.ts.
//
//   GET    /api/documents/:kind              -> StoredDocument, or 404 noDocument
//   PUT    /api/documents/:kind              { content, version }  -> DocumentSaved, or 409 versionConflict
//   DELETE /api/documents/:kind?version=3    -> 204, or 409 versionConflict
//
// The business is the session's, never a part of the address. Owners and
// managers only: employees will see the schedule in use another way (6.6).
import {
  checkResult,
  DOCUMENT_KINDS,
  type ApiError,
  type DocumentKind,
  type DocumentSaved,
  type SaveDocumentRequest,
  type StoredDocument,
} from '@schedule-search/shared'
import type { FastifyInstance, FastifyReply } from 'fastify'
import type { DatabaseSync } from 'node:sqlite'
import { managersOnly } from '../auth/guard.ts'
import { deleteDocument, readDocument, saveDocument, type Saved } from './store.ts'

const params = {
  type: 'object',
  required: ['kind'],
  properties: { kind: { type: 'string', enum: [...DOCUMENT_KINDS] } },
}
const saveBody = {
  type: 'object',
  additionalProperties: false,
  required: ['content', 'version'],
  properties: { content: { type: 'object' }, version: { type: 'integer', minimum: 0 } },
}
// A query string is text, and the server does not turn text into numbers (A15)
const deleteQuery = {
  type: 'object',
  additionalProperties: false,
  required: ['version'],
  properties: { version: { type: 'string', pattern: '^[0-9]{1,9}$' } },
}

const send = (reply: FastifyReply, status: number, body: ApiError) => reply.code(status).send(body)

function conflict(reply: FastifyReply, saved: Extract<Saved, { ok: false }>) {
  return send(reply, 409, {
    error: 'versionConflict',
    message: 'someone else saved this in the meantime',
    currentVersion: saved.currentVersion,
  })
}

/**
 * What the server checks in a document. Most are the site's own work, and
 * only need to be an object. The result in use is the engine's, and will be
 * shown to employees: it must be a result of the contract (A8).
 */
function documentProblem(kind: DocumentKind, content: Record<string, unknown>): string | null {
  if (kind !== 'inUse') return null
  if (typeof content.fileName !== 'string') return 'fileName must be text'
  const rank = content.chosenRank
  if (rank !== null && !(Number.isInteger(rank) && (rank as number) >= 1)) return 'chosenRank must be null or 1 and up'
  const check = checkResult(content.result)
  return check.ok ? null : 'result is not a result of the contract'
}

type KindParams = { kind: DocumentKind }

export function documentRoutes(app: FastifyInstance, db: DatabaseSync) {
  const manage = { preValidation: managersOnly }

  app.get<{ Params: KindParams }>('/api/documents/:kind', { ...manage, schema: { params } }, async (request, reply) => {
    const stored = readDocument(db, request.auth!.business.id, request.params.kind)
    if (!stored) return send(reply, 404, { error: 'noDocument', message: 'nothing saved yet' })
    const body: StoredDocument = stored
    return body
  })

  app.put<{ Params: KindParams; Body: SaveDocumentRequest }>(
    '/api/documents/:kind',
    { ...manage, schema: { params, body: saveBody } },
    async (request, reply) => {
      const { kind } = request.params
      const content = request.body.content as Record<string, unknown>
      const problem = documentProblem(kind, content)
      if (problem) return send(reply, 400, { error: 'invalidDocument', message: problem })

      const { auth } = request
      const saved = saveDocument(
        db,
        auth!.business.id,
        kind,
        content,
        request.body.version,
        auth!.person.id,
        new Date(),
      )
      if (!saved.ok) return conflict(reply, saved)
      const body: DocumentSaved = { version: saved.version }
      return body
    },
  )

  app.delete<{ Params: KindParams; Querystring: { version: string } }>(
    '/api/documents/:kind',
    { ...manage, schema: { params, querystring: deleteQuery } },
    async (request, reply) => {
      const deleted = deleteDocument(db, request.auth!.business.id, request.params.kind, Number(request.query.version))
      if (!deleted.ok) return conflict(reply, deleted)
      return reply.code(204).send()
    },
  )
}
