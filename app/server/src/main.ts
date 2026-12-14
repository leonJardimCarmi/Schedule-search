// Starts the server (A13). Only on this computer (127.0.0.1): nothing outside
// it can reach the server until users and permissions exist (stage 6).
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { buildApp } from './app.ts'
import { databasePath, openDatabase } from './db/database.ts'
import { findEngine, isDebugBuild } from './engine/findEngine.ts'
import { smtpMailerFromEnv } from './mail/mailer.ts'
import { repoRoot } from './paths.ts'

const port = Number(process.env.PORT ?? 3000)
const engine = findEngine({ repoRoot })
// The built site, when there is one (npm run build). Its index.html is the sign.
const dist = join(repoRoot, 'app', 'web', 'dist')
const webRoot = existsSync(join(dist, 'index.html')) ? dist : undefined

// The database (A22), brought up to date before the server starts. A server
// that cannot open it does not start: it would lose what users save.
const dbPath = databasePath()
let db
try {
  db = openDatabase(dbPath)
} catch (error) {
  console.error(`cannot open the database: ${dbPath}`, error)
  process.exit(1)
}

// COOKIE_SECURE=1 once the server is behind HTTPS: the cookie then never travels unencrypted.
// The site's address, for links in emails (6.8): APP_URL, or the dev server
// next to this one (npm run dev:server passes --dev), or this server
const appUrl =
  process.env.APP_URL ?? (process.argv.includes('--dev') ? 'http://localhost:5173' : `http://127.0.0.1:${port}`)
// SMTP_HOST and the rest set: real email (Gmail, say); otherwise in the log
const mailer = smtpMailerFromEnv() ?? undefined

const app = buildApp({
  logger: true,
  engine,
  webRoot,
  db,
  secureCookies: process.env.COOKIE_SECURE === '1',
  mailer,
  appUrl,
})
app.addHook('onClose', async () => db.close())
app.log.info(`database: ${dbPath}`)
const mail = mailer ? `sent by ${process.env.SMTP_HOST}` : 'written in this log (SMTP_HOST is not set)'
app.log.info(`links in emails go to ${appUrl}; email is ${mail}`)

// Without an engine the server still starts: opening a saved result works
// without one. Searching will not, and the log says why.
if (engine.found) {
  app.log.info(`engine: ${engine.command.file} (from ${engine.source})`)
  if (isDebugBuild(engine.command.file)) {
    app.log.warn('this is a Debug build of the engine, which searches many times slower: build x64-Release')
  }
} else {
  app.log.warn(
    `engine not found. Build it (Release is faster), or set ENGINE_PATH. Looked in:\n  ${engine.tried.join('\n  ')}`,
  )
}

try {
  await app.listen({ host: '127.0.0.1', port })
  app.log.info(
    webRoot
      ? `the app: http://127.0.0.1:${port}`
      : 'no built site (npm run build): only /api. In development the site is at http://localhost:5173 (npm run dev)',
  )
} catch (error) {
  app.log.error(error)
  process.exit(1)
}
