# schedule_search app

The app around the `schedule_search` engine: a web site for the manager now,
a server and a phone app later. It works only through the contract in
[`../contract/`](../contract/CONTRACT.md): the engine writes a result as JSON,
and the app shows it. The app never calls the engine's code (DECISIONS D53).

## What is here

```
app/
├── package.json   the workspace root: shared scripts, and the list of workspaces
├── web/           the web site: React, TypeScript, Vite and Mantine
│   └── src/theme.ts   the app's look (colors, fonts, spacing), one file for the designer
├── server/        the server: Node and Fastify; the API, the built site, and the engine
└── shared/        TypeScript types made from the contract's JSON Schema
    └── src/generated/  made by a script; do not edit by hand
```

The packages are npm workspaces: `web` imports `@schedule-search/shared` from
the folder next to it, not from the internet.

## Using it

You need [Node.js](https://nodejs.org) 24.15 or newer, which comes with npm
(the server keeps its data with Node's own `node:sqlite`), and the engine built (in Visual Studio, x64-Release: much faster than
Debug).

```powershell
cd app
npm install      # once, and again after packages change
npm start        # builds the site, starts the server: http://127.0.0.1:3000
```

One program at one address: the server serves the built site (`web/dist`) and
the API, and runs the engine. Ctrl+C stops it.

### On a phone (PWA)

The built site is an app a phone can add to its home screen: it opens without
the browser's bar (`web/public/manifest.webmanifest`), and its files are kept
on the phone (`web/public/sw.js`, the site's own files only, never `/api`).
An employee who has no connection sees the shifts they saw last, said to be
from then; signing out deletes them. Only `npm start` has this: in
development (`npm run dev`) the service worker is not registered, so a change
always shows.

A phone offers "add to home screen" only over HTTPS (or on `localhost` itself),
so on a real phone it comes with putting the server on the internet. Until
then, Chrome's phone view (F12, then Ctrl+Shift+M) and its Application tab
show the manifest and the service worker. The icons in `web/public/icons/`
are temporary, until the app is designed.

## Developing it

Two windows, so a change to the code shows at once:

```powershell
cd app
npm run dev      # the site, then open http://localhost:5173
```

`npm run dev` keeps running while you use the site, and reloads it when the
code changes. Ctrl+C stops it.

The server runs in the second window:

```powershell
cd app
npm run dev:server   # http://127.0.0.1:3000/api/health answers {"status":"ok","engine":"found"}
```

The server runs the engine for a search. It finds the engine's program by
itself, in the build folders, the faster Release build first:
`out/build/x64-Release`, `out/build/x64-Debug` (Visual Studio), then
`build/Release`, `build/Debug` and `build` (CMake). To use another one, set
`ENGINE_PATH` (absolute, or relative to the repository). Without an engine
the server still starts, `/api/health` says `"engine":"missing"`, and its log
says every place it looked.

The server keeps accounts and saved work in a SQLite database, one file:
`server/data/app.db`, which Git ignores (it holds real people's accounts).
To keep it elsewhere, set `DATABASE_PATH`. The server makes the file the
first time, and brings its tables up to date each time it starts: every
change to them is a numbered SQL file in `server/src/db/migrations/`, and
only the ones the database has not had run. A new migration is a new file
with the next number; one that is already in Git is never changed.

Everything in the app is behind signing in. The first time, open the site and
choose **פתיחת חשבון**: whoever signs up opens the business and is its owner.
Passwords are kept only as scrypt hashes, and a sign-in lasts 30 days from the
last time it was used. Once the server is behind HTTPS, set `COOKIE_SECURE=1`
so the sign-in cookie never travels unencrypted.

Owners and managers who forget their password get a link by email (valid
for one hour). Without an email server set up, the server writes the email,
with its link, in its log, so it can be tried on one computer. To send real
email, set an SMTP server before starting the server. For Gmail, make an app
password (Google account, Security, 2-Step Verification, App passwords) and:

```powershell
$env:SMTP_HOST = "smtp.gmail.com"
$env:SMTP_PORT = "587"
$env:SMTP_USER = "you@gmail.com"
$env:SMTP_PASS = "the app password"
npm start
```

The links in emails go to `APP_URL` if it is set, to the dev server
(`http://localhost:5173`) with `npm run dev:server`, and otherwise to the
server itself; never to the address a request claims (Host header injection).

In development the site sends every `/api/...` request to the server (Vite's
proxy), so both look like one address to the browser. The server runs its
TypeScript directly (Node strips the types), with no build step, and listens
only on this computer.

The page **בניית סידור** (`/build`) builds a problem in tabs (more come in
stage 4), keeps it in the browser, opens and saves problem files (such as
`data/cafe_december.json`), and in its tab **חיפוש** sends it to the
server, shows the search while it runs, can stop it, and opens its result in
the other pages.

### The server's API

One search at a time (a second one gets 409), and the last one stays in the
server's memory. The messages are typed in `shared/src/api.ts`; every error is
`{ "error": "<code>", "message": "..." }`.

| Request | What it does |
|---|---|
| `POST /api/runs` | Starts a search: `{ "problem": {...}, "options": { "timeLimit": 30 } }`. The problem is checked against `contract/problem.schema.json` first (400 with the places that do not match) |
| `GET /api/runs/current` | Where it stands: running or finished, the last progress event |
| `GET /api/runs/current/events` | Its progress, live, as Server-Sent Events: `progress` events (numbered, so a browser that reconnects gets only what it missed), then `end` |
| `POST /api/runs/current/stop` | Asks the engine to stop; it ends with the best schedule so far |
| `GET /api/runs/current/result` | The result, checked against `contract/result.schema.json` (409 while it runs, 502 if the engine gave none) |
| `POST /api/check` | Checks a hand-made schedule against the rules, with no search: `{ "problem": {...}, "schedule": { "assignments": { "SUN-M": [104] } } }`. Quick, so several may run at once, even during a search |
| `POST /api/explain` | The same, and whether an employee could also work a shift, and why not: `..., "employee": 102, "shift": "MON-E"` |

, allow scripts
for your user once: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

## Commands (from `app/`)

| Command | What it does |
|---|---|
| `npm start` | Builds the site and starts the server, which serves both: the app in use |
| `npm run dev` | The development server of the site |
| `npm run dev:server` | The server, restarted on every change |
| `npm run build` | Type-checks and builds the site into `web/dist/` |
| `npm test` | All the tests (Vitest), once |
| `npm run lint` | Looks for common mistakes (oxlint) |
| `npm run typecheck` | Type-checks `shared` and `server` |
| `npm run generate` | Makes the types again from the contract |
| `npm run generate:check` | Fails if the types are not what the contract gives (for CI) |

In one workspace, `npm run test:watch` runs its tests again on every change.

## When the contract changes

The schema in `contract/` belongs to the engine. After it changes:

1. `npm run generate` writes `shared/src/generated/result.ts` again
2. The diff of that file shows exactly what changed in the types
3. `npm run build` shows every place in the app that has to follow

The generated file is committed, so the site runs without a generation step;
`npm run generate:check` catches a file that was not made again.

## Tests

- **web:** components are rendered in jsdom, a browser simulated in Node,
  with the same providers as the real app (`web/src/test/render.tsx`), and
  found the way a user finds them: by role and text (Testing Library)
- **server:** the routes are called with `app.inject()`, with no network.
  The engine runner is tested against a small fake engine
  (`server/src/engine/test/fake-engine.mjs`) that answers the way the
  engine does, and against the real engine when one is built (on CI, where
  it is not built, those tests are skipped). The API's tests start searches
  with the fake engine, and read the live event stream over the network
- **the run page:** `web/src/test/fakeServer.ts` stands in for the server
  (it replaces `fetch` and `EventSource`, which jsdom does not have), so a
  test says what each request answers and sends the progress events itself
- **shared:** every example in `contract/examples/` has the `formatVersion`
  the app supports, so a new version of the contract fails here first
- **end to end (`e2e/`, Playwright):** real browsers the size of a phone,
  Chrome (360 wide, an Android) and Safari's engine (390, an iPhone),
  against the built site and the server on port 3100, with a database of
  their own made afresh for every run. The round from opening to putting it
  into the problem, an employee's first sign-in and shifts (and, in Chrome,
  with no connection), and every page of the manager within the screen.
  Once, and after Playwright is updated: `npm run e2e:install`. Then
  `npm run e2e`; when one fails, a report opens with a screenshot and a
  trace. CI runs them on every push, and keeps the report when one fails
