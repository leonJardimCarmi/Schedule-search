// The server's database: one SQLite file, through Node's own node:sqlite
// (A22), with no package to install. Every query uses ? parameters, never
// text joined into the SQL, so what a user types is never run as SQL.
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { repoRoot } from '../paths.ts'
import { migrate, readMigrations } from './migrate.ts'

/** Where the database is: DATABASE_PATH, or app/server/data/app.db, which Git ignores */
export function databasePath(env: NodeJS.ProcessEnv = process.env): string {
  return env.DATABASE_PATH || join(repoRoot, 'app', 'server', 'data', 'app.db')
}

/**
 * Opens the database, and brings its structure up to date. ':memory:' is a
 * database that lives only as long as it is open, for the tests.
 */
export function openDatabase(path: string): DatabaseSync {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  // SQLite itself checks REFERENCES only when a connection asks it to.
  // node:sqlite asks by default; it is written here so it is not lost.
  const db = new DatabaseSync(path, { enableForeignKeyConstraints: true })
  try {
    if (path !== ':memory:') {
      // Readers do not wait for a writer, and a write is safe if the
      // computer stops in the middle. busy_timeout waits a little for a
      // lock instead of failing at once.
      db.exec('PRAGMA journal_mode = WAL')
      db.exec('PRAGMA busy_timeout = 5000')
    }
    migrate(db, readMigrations(new URL('./migrations/', import.meta.url)))
  } catch (error) {
    db.close()
    throw error
  }
  return db
}
