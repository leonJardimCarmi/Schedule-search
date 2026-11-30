# Test fixtures

`cafe_december.grid.txt` is what the engine's console prints for the café
example (`--view grid`, D42, D44). The web table must put the same people in
the same cells (`WeekTable.test.tsx`). Made from the repository root with:

```
schedule_search data/cafe_december.json --max-nodes 1000000 --time-limit 600 --color never
```

the same command that made `contract/examples/cafe_december.result.json`, so
the two always describe the same schedule. Make both again together.
