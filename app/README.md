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
├── server/        the server: Node and Fastify; runs the engine (from stage 3)
└── shared/        TypeScript types made from the contract's JSON Schema
    └── src/generated/  made by a script; do not edit by hand
```

The packages are npm workspaces: `web` imports `@schedule-search/shared` from
the folder next to it, not from the internet.

## Running it

You need [Node.js](https://nodejs.org) LTS (22 or newer), which comes with npm.

```powershell
cd app
npm install      # once, and again after packages change
npm run dev      # then open http://localhost:5173
```

`npm run dev` keeps running while you use the site, and reloads it when the
code changes. Ctrl+C stops it.

The server runs in a second window, next to it:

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

In development the site sends every `/api/...` request to the server (Vite's
proxy), so both look like one address to the browser. The server runs its
TypeScript directly (Node strips the types), with no build step, and listens
only on this computer.

On Windows, if PowerShell says that running scripts is disabled, allow scripts
for your user once: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

## Commands (from `app/`)

| Command | What it does |
|---|---|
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
  it is not built, those tests are skipped)
- **shared:** every example in `contract/examples/` has the `formatVersion`
  the app supports, so a new version of the contract fails here first
