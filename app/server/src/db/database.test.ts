import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { databasePath, openDatabase } from './database.ts'
import { migrate, readMigrations } from './migrate.ts'

const now = '2026-12-08T10:00:00.000Z'

function addBusiness(db: DatabaseSync, code = 'cafe-tlv'): number {
  const added = db.prepare('INSERT INTO businesses (name, code, created_at) VALUES (?, ?, ?)').run('Cafe', code, now)
  return Number(added.lastInsertRowid)
}

function addPerson(db: DatabaseSync, email: string | null = 'dana@example.com'): number {
  const added = db
    .prepare('INSERT INTO people (email, display_name, created_at) VALUES (?, ?, ?)')
    .run(email, 'Dana', now)
  return Number(added.lastInsertRowid)
}

function addMember(db: DatabaseSync, business: number, person: number, role = 'owner') {
  db.prepare('INSERT INTO memberships (business_id, person_id, role, created_at) VALUES (?, ?, ?, ?)').run(
    business,
    person,
    role,
    now,
  )
}

function count(db: DatabaseSync, table: 'memberships' | 'sessions'): number {
  return Number(db.prepare(`SELECT count(*) AS n FROM ${table}`).get()?.n)
}

describe('the accounts tables (migration 001)', () => {
  let db: DatabaseSync
  beforeEach(() => {
    db = openDatabase(':memory:')
  })
  afterEach(() => db.close())

  it('keeps a business, a person and a role', () => {
    const business = addBusiness(db)
    const person = addPerson(db)
    addMember(db, business, person, 'owner')
    const row = db
      .prepare(
        `SELECT b.code, p.display_name, m.role FROM memberships m
         JOIN businesses b ON b.id = m.business_id JOIN people p ON p.id = m.person_id`,
      )
      .get()
    expect({ ...row }).toEqual({ code: 'cafe-tlv', display_name: 'Dana', role: 'owner' })
  })

  it('lets one person be in two businesses', () => {
    const person = addPerson(db)
    addMember(db, addBusiness(db, 'cafe-tlv'), person, 'owner')
    addMember(db, addBusiness(db, 'cafe-haifa'), person, 'manager')
    expect(count(db, 'memberships')).toBe(2)
  })

  it('treats an email the same whatever its letter case', () => {
    addPerson(db, 'dana@example.com')
    expect(() => addPerson(db, 'Dana@Example.COM')).toThrow(/UNIQUE/)
  })

  it('allows several people with no email', () => {
    addPerson(db, null)
    addPerson(db, null)
  })

  it('refuses a role that does not exist', () => {
    expect(() => addMember(db, addBusiness(db), addPerson(db), 'admin')).toThrow(/CHECK/)
  })

  it('refuses a business code with capitals, spaces or Hebrew', () => {
    for (const code of ['Cafe', 'my cafe', 'קפה', 'ab']) {
      expect(() => addBusiness(db, code), code).toThrow(/CHECK/)
    }
    addBusiness(db, 'cafe-2')
  })

  it('refuses a membership of a person who does not exist', () => {
    expect(() => addMember(db, addBusiness(db), 999)).toThrow(/FOREIGN KEY/)
  })

  it('refuses a value of the wrong type', () => {
    expect(() =>
      db
        .prepare(
          'INSERT INTO sessions (token_hash, person_id, business_id, created_at, expires_at) VALUES (?, ?, ?, ?, ?)',
        )
        .run('hash', 'not a number', 1, now, now),
    ).toThrow(/cannot store TEXT value in INTEGER column/)
  })

  it('removes the memberships and sessions of a deleted business', () => {
    const business = addBusiness(db)
    const person = addPerson(db)
    addMember(db, business, person)
    db.prepare(
      'INSERT INTO sessions (token_hash, person_id, business_id, created_at, expires_at) VALUES (?, ?, ?, ?, ?)',
    ).run('hash', person, business, now, now)
    db.prepare('DELETE FROM businesses WHERE id = ?').run(business)
    expect(count(db, 'memberships')).toBe(0)
    expect(count(db, 'sessions')).toBe(0)
  })
})

describe('openDatabase on a file', () => {
  let folder: string
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'database-'))
  })
  afterEach(() => rmSync(folder, { recursive: true, force: true }))

  it('makes its folder, and keeps the data after it is closed', () => {
    const path = join(folder, 'data', 'app.db')
    const db = openDatabase(path)
    addBusiness(db)
    db.close()

    const again = openDatabase(path)
    expect(again.prepare('SELECT code FROM businesses').get()).toEqual({ code: 'cafe-tlv' })
    expect(again.prepare('PRAGMA journal_mode').get()).toEqual({ journal_mode: 'wal' })
    again.close()
  })
})

describe('a database from before a new migration', () => {
  let folder: string
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'database-'))
  })
  afterEach(() => rmSync(folder, { recursive: true, force: true }))

  it('gets the new tables when it opens, and keeps its data', () => {
    const path = join(folder, 'app.db')
    // A database as the server of step 6.1 left it: only migration 001
    const old = new DatabaseSync(path)
    migrate(old, readMigrations(new URL('./migrations/', import.meta.url)).slice(0, 1))
    addBusiness(old)
    old.close()

    const db = openDatabase(path)
    // Every migration from 002 on ran, whatever their number
    const migrations = db.prepare('SELECT id FROM migrations ORDER BY id').all()
    const all = readMigrations(new URL('./migrations/', import.meta.url))
    expect(migrations.map((row) => row.id)).toEqual(all.map((m) => m.id))
    expect(db.prepare('SELECT code FROM businesses').get()).toEqual({ code: 'cafe-tlv' })
    expect(db.prepare('SELECT count(*) AS n FROM business_documents').get()).toEqual({ n: 0 })
    db.close()
  })

  it('from 7.1, a round and what was sent to it: deleted by 007, and the next round has shifts', () => {
    const path = join(folder, 'app.db')
    const old = new DatabaseSync(path, { enableForeignKeyConstraints: true })
    migrate(old, readMigrations(new URL('./migrations/', import.meta.url)).slice(0, 6))
    addBusiness(old)
    old
      .prepare(
        `INSERT INTO availability_rounds (business_id, period_start, period_end, deadline, created_at)
         VALUES (1, '2027-01-01', '2027-01-31', '2026-12-20', '2026-12-13T10:00:00Z')`,
      )
      .run()
    old
      .prepare(
        `INSERT INTO availability_submissions (round_id, employee_id, lines, submitted_at)
         VALUES (1, 101, '[]', '2026-12-13T11:00:00Z')`,
      )
      .run()
    old.close()

    const db = openDatabase(path)
    expect(db.prepare('SELECT count(*) AS n FROM availability_rounds').get()).toEqual({ n: 0 })
    expect(db.prepare('SELECT count(*) AS n FROM availability_submissions').get()).toEqual({ n: 0 })
    expect(db.prepare('SELECT code FROM businesses').get()).toEqual({ code: 'cafe-tlv' })
    db.close()
  })

  it('from 7.2b, what was sent: deleted by 008, and the round stays', () => {
    const path = join(folder, 'app.db')
    const old = new DatabaseSync(path, { enableForeignKeyConstraints: true })
    migrate(old, readMigrations(new URL('./migrations/', import.meta.url)).slice(0, 7))
    addBusiness(old)
    old
      .prepare(
        `INSERT INTO availability_rounds (business_id, period_start, period_end, deadline, created_at, shifts)
         VALUES (1, '2027-01-01', '2027-01-31', '2026-12-20', '2026-12-14T10:00:00Z', '[]')`,
      )
      .run()
    old
      .prepare(
        `INSERT INTO availability_submissions (round_id, employee_id, answers, days, submitted_at)
         VALUES (1, 101, '[{"shift":"0103-M","type":"unavailable"}]', '[]', '2026-12-14T11:00:00Z')`,
      )
      .run()
    old.close()

    const db = openDatabase(path)
    expect(db.prepare('SELECT count(*) AS n FROM availability_submissions').get()).toEqual({ n: 0 })
    expect(db.prepare('SELECT count(*) AS n FROM availability_rounds').get()).toEqual({ n: 1 })
    db.close()
  })
})

describe('databasePath', () => {
  it('is DATABASE_PATH when it is set', () => {
    expect(databasePath({ DATABASE_PATH: '/srv/schedule/app.db' })).toBe('/srv/schedule/app.db')
  })

  it('is in app/server/data otherwise', () => {
    expect(databasePath({}).replaceAll('\\', '/')).toMatch(/\/app\/server\/data\/app\.db$/)
  })
})
