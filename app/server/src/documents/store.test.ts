import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { registerBusiness } from '../auth/accounts.ts'
import { openDatabase } from '../db/database.ts'
import { deleteDocument, readDocument, saveDocument } from './store.ts'

const now = new Date('2026-12-08T10:00:00.000Z')
let db: DatabaseSync
let cafe: number
let bakery: number
let dana: number

function addBusiness(code: string, email: string) {
  const input = { businessName: code, businessCode: code, displayName: code, email, passwordHash: 'x' }
  const registered = registerBusiness(db, input, now)
  if (!registered.ok) throw new Error('not registered')
  return registered
}

beforeEach(() => {
  db = openDatabase(':memory:')
  ;({ businessId: cafe, personId: dana } = addBusiness('cafe', 'dana@example.com'))
  bakery = addBusiness('bakery', 'avi@example.com').businessId
})
afterEach(() => db.close())

describe('a business document', () => {
  it('is saved, read back, and gets version 1, then 2', () => {
    expect(saveDocument(db, cafe, 'draft', { a: 1 }, 0, dana, now)).toEqual({ ok: true, version: 1 })
    expect(saveDocument(db, cafe, 'draft', { a: 2 }, 1, dana, now)).toEqual({ ok: true, version: 2 })
    expect(readDocument(db, cafe, 'draft')).toEqual({ content: { a: 2 }, version: 2, updatedAt: now.toISOString() })
  })

  it('is nothing before it is saved', () => {
    expect(readDocument(db, cafe, 'draft')).toBeNull()
  })

  it('belongs to its business only', () => {
    saveDocument(db, cafe, 'draft', { secret: 'cafe' }, 0, dana, now)
    expect(readDocument(db, bakery, 'draft')).toBeNull()
    expect(saveDocument(db, bakery, 'draft', { mine: 'bakery' }, 0, dana, now).ok).toBe(true)
    expect(readDocument(db, cafe, 'draft')?.content).toEqual({ secret: 'cafe' })
  })

  it('a save made from an old version is refused, and says the current one', () => {
    saveDocument(db, cafe, 'draft', { by: 'dana' }, 0, dana, now)
    saveDocument(db, cafe, 'draft', { by: 'avi' }, 1, dana, now)
    expect(saveDocument(db, cafe, 'draft', { by: 'dana again' }, 1, dana, now)).toEqual({
      ok: false,
      currentVersion: 2,
    })
    expect(readDocument(db, cafe, 'draft')?.content).toEqual({ by: 'avi' })
  })

  it('two who both start a new one: the second is refused', () => {
    expect(saveDocument(db, cafe, 'template', { by: 'dana' }, 0, dana, now).ok).toBe(true)
    expect(saveDocument(db, cafe, 'template', { by: 'avi' }, 0, dana, now)).toEqual({ ok: false, currentVersion: 1 })
  })

  it('is deleted only from the version it was read at', () => {
    saveDocument(db, cafe, 'handMade', { a: 1 }, 0, dana, now)
    saveDocument(db, cafe, 'handMade', { a: 2 }, 1, dana, now)
    expect(deleteDocument(db, cafe, 'handMade', 1)).toEqual({ ok: false, currentVersion: 2 })
    expect(deleteDocument(db, cafe, 'handMade', 2)).toEqual({ ok: true, version: 0 })
    expect(readDocument(db, cafe, 'handMade')).toBeNull()
  })

  it('goes with its business when the business is deleted', () => {
    saveDocument(db, cafe, 'draft', { a: 1 }, 0, dana, now)
    db.prepare('DELETE FROM businesses WHERE id = ?').run(cafe)
    expect(db.prepare('SELECT count(*) AS n FROM business_documents').get()?.n).toBe(0)
  })

  it('stays when the person who saved it is removed', () => {
    saveDocument(db, cafe, 'draft', { a: 1 }, 0, dana, now)
    db.prepare('DELETE FROM people WHERE id = ?').run(dana)
    expect(readDocument(db, cafe, 'draft')?.content).toEqual({ a: 1 })
  })
})
