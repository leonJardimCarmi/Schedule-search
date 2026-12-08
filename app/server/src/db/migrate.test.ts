import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, describe, expect, it } from 'vitest'
import { migrate, readMigrations, type Migration } from './migrate.ts'

const first: Migration = { id: 1, name: 'first', sql: 'CREATE TABLE a (x INTEGER) STRICT' }
const second: Migration = { id: 2, name: 'second', sql: 'CREATE TABLE b (y INTEGER) STRICT' }

function tables(db: DatabaseSync): string[] {
  const rows = db.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' ORDER BY name").all()
  return rows.map((row) => String(row.name))
}

describe('migrate', () => {
  it('runs every migration on a new database, and records it', () => {
    const db = new DatabaseSync(':memory:')
    expect(migrate(db, [first, second])).toEqual([1, 2])
    expect(tables(db)).toEqual(['a', 'b', 'migrations'])
    const recorded = db.prepare('SELECT id, name FROM migrations ORDER BY id').all()
    expect(recorded.map((row) => ({ ...row }))).toEqual([
      { id: 1, name: 'first' },
      { id: 2, name: 'second' },
    ])
  })

  it('runs only the new migrations, and keeps the data', () => {
    const db = new DatabaseSync(':memory:')
    migrate(db, [first])
    db.exec('INSERT INTO a (x) VALUES (7)')
    expect(migrate(db, [first, second])).toEqual([2])
    expect(migrate(db, [first, second])).toEqual([])
    expect(db.prepare('SELECT x FROM a').get()).toEqual({ x: 7 })
  })

  it('leaves nothing of a migration that fails half way', () => {
    const db = new DatabaseSync(':memory:')
    const broken: Migration = {
      id: 2,
      name: 'broken',
      sql: 'CREATE TABLE b (y INTEGER) STRICT; CREATE TABLE a (x INTEGER)',
    }
    migrate(db, [first])
    expect(() => migrate(db, [first, broken])).toThrow('migration 2_broken failed')
    expect(tables(db)).toEqual(['a', 'migrations'])
    expect(migrate(db, [first, second])).toEqual([2])
  })

  it('refuses a database from a newer server', () => {
    const db = new DatabaseSync(':memory:')
    migrate(db, [first, second])
    expect(() => migrate(db, [first])).toThrow('the database has migration 2, and this server knows only 1')
  })
})

describe('readMigrations', () => {
  let folder: string
  afterEach(() => rmSync(folder, { recursive: true, force: true }))

  function folderWith(files: string[]): URL {
    folder = mkdtempSync(join(tmpdir(), 'migrations-'))
    for (const file of files) writeFileSync(join(folder, file), 'SELECT 1')
    return pathToFileURL(folder + '/')
  }

  it('reads the files in order of their number', () => {
    const migrations = readMigrations(folderWith(['002_more.sql', '001_start.sql', 'README.md']))
    expect(migrations.map(({ id, name }) => ({ id, name }))).toEqual([
      { id: 1, name: 'start' },
      { id: 2, name: 'more' },
    ])
  })

  it('refuses a gap in the numbers', () => {
    expect(() => readMigrations(folderWith(['001_start.sql', '003_more.sql']))).toThrow('expected 2, found 3')
  })

  it('refuses two files with the same number', () => {
    expect(() => readMigrations(folderWith(['001_start.sql', '001_other.sql']))).toThrow('expected 2, found 1')
  })

  it('refuses a file name without a number', () => {
    expect(() => readMigrations(folderWith(['start.sql']))).toThrow('not like 001_name.sql: start.sql')
  })
})
