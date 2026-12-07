# Fixtures of the hand-made schedule

`week_check.result.json` is what the engine answers to a check (`--check`,
A21) of the week example, with Avi (102) also in Monday's morning shift, so
he rests only 8 hours (`min-rest`, a violation, `breaksRule` on him there).
Made by the engine, from the repository's root:

```
schedule_search data/example_week.json --check mine.json --json -
```

with `mine.json`:

```json
{ "assignments": { "SUN-M": [104, 101], "SUN-E": [102], "SUN-N": [103], "MON-M": [101, 102],
  "MON-E": [104], "MON-N": [103], "TUE-M": [102], "TUE-E": [102] } }
```

`week_explain.result.json` is the engine's answer to "could Avi (102) also
work Monday's evening (MON-E), in that schedule?" (5.5): not available, and
two hard rules say no.

```
schedule_search data/example_week.json --check mine.json --explain 102 MON-E --json -
```

The site's tests answer `POST /api/check` and `POST /api/explain` with them (`test/fakeServer.ts`), so
they see the engine's own layout and marks. Made again when the contract
changes (`formatVersion`).
