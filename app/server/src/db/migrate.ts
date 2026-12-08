// Migrations: every change to the database's structure is a numbered SQL
// file in migrations/ (001_accounts.sql, 002_...). The database remembers
// which have run, and only the new ones run, in order, so a new table never
// costs the data that is already there (A22).
import type { DatabaseSync } from 'node:sqlite'
import { readdirSync, readFileSync } from 'node:fs'

export interface Migration {
  id: number
  name: string
  sql: string
}

const FILE_NAME = /^(\d{3})_([a-z0-9_]+)\.sql$/

/** The migrations in a folder, in order. A file that breaks the rules is an error, not skipped. */
export function readMigrations(folder: URL): Migration[] {
  const migrations = readdirSync(folder)
    .filter((file) => file.endsWith('.sql'))
    .map((file) => {
      const match = FILE_NAME.exec(file)
      if (!match) throw new Error(`migration file name is not like 001_name.sql: ${file}`)
      return { id: Number(match[1]), name: match[2], sql: readFileSync(new URL(file, folder), 'utf8') }
    })
    .sort((a, b) => a.id - b.id)
  migrations.forEach((migration, index) => {
    if (migration.id !== index + 1) {
      throw new Error(
        `migrations must be numbered 1, 2, 3... with no gaps: expected ${index + 1}, found ${migration.id}`,
      )
    }
  })
  return migrations
}

/** Runs the migrations the database has not had yet. Returns the ids that ran. */
export function migrate(db: DatabaseSync, migrations: Migration[]): number[] {
  db.exec(`CREATE TABLE IF NOT EXISTS migrations (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    applied_at TEXT NOT NULL
  ) STRICT`)
  const done = db.prepare('SELECT id FROM migrations ORDER BY id').all() as { id: number }[]
  const newest = done.at(-1)?.id ?? 0
  // A database from a newer version of the server: its tables may not be
  // what this code expects, so it is not used rather than damaged.
  if (newest > migrations.length) {
    throw new Error(`the database has migration ${newest}, and this server knows only ${migrations.length}`)
  }

  const ran: number[] = []
  const record = db.prepare('INSERT INTO migrations (id, name, applied_at) VALUES (?, ?, ?)')
  for (const migration of migrations.slice(newest)) {
    // All of a migration, or none of it: one that fails half way would
    // leave tables that the next run cannot make sense of.
    db.exec('BEGIN')
    try {
      db.exec(migration.sql)
      record.run(migration.id, migration.name, new Date().toISOString())
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw new Error(`migration ${migration.id}_${migration.name} failed`, { cause: error })
    }
    ran.push(migration.id)
  }
  return ran
}
