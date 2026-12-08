// One document of the business (step 6.4): loaded from the server once, then
// every change is shown at once and saved a moment later (the last of quick
// changes, not each one). Saves go one at a time, each from the version the
// last one made. A save that fails is not retried by itself: the change stays
// on the screen, the app says so (SaveProblems), and the next change, which
// sends the whole document, saves it too.
import type { DocumentKind } from '@schedule-search/shared'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useDocuments } from './documentsContext.ts'
import { isConflict } from './store.ts'

export type Synced<T> =
  | { status: 'loading' }
  | { status: 'failed' }
  /** value null: nothing saved yet (or deleted) */
  | { status: 'ready'; value: T | null }

/** Nothing waits to be saved */
const NOTHING = Symbol('nothing')

export function useSyncedDocument<T>(
  kind: DocumentKind,
  /** The content, if it has the shape of this kind; anything else is not trusted */
  read: (content: unknown) => T | null,
): [Synced<T>, (next: T | null | ((current: T | null) => T | null)) => void, () => void] {
  const { store, report } = useDocuments()
  const [state, setState] = useState<Synced<T>>({ status: 'loading' })
  const [loads, setLoads] = useState(0)
  const version = useRef(0)
  const pending = useRef<T | null | typeof NOTHING>(NOTHING)
  const saving = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const readRef = useRef(read)
  /** The value now, so a change made right after another builds on it */
  const latest = useRef<T | null>(null)

  const reload = useCallback(() => {
    pending.current = NOTHING
    clearTimeout(timer.current)
    report(kind, null)
    setState({ status: 'loading' })
    setLoads((n) => n + 1)
  }, [kind, report])

  useEffect(() => {
    let current = true
    store.load(kind).then(
      (loaded) => {
        if (!current) return
        version.current = loaded?.version ?? 0
        latest.current = loaded ? readRef.current(loaded.content) : null
        setState({ status: 'ready', value: latest.current })
      },
      () => current && setState({ status: 'failed' }),
    )
    return () => {
      current = false
    }
  }, [store, kind, loads])

  const flush = useCallback(async () => {
    if (saving.current) return // the save that runs takes what waits, when it ends
    saving.current = true
    while (pending.current !== NOTHING) {
      const value = pending.current
      pending.current = NOTHING
      try {
        if (value === null) {
          if (version.current > 0) await store.remove(kind, version.current)
          version.current = 0
        } else {
          version.current = await store.save(kind, value, version.current)
        }
        report(kind, null)
      } catch (error) {
        // Not saved. The value stays on the screen, and the next change saves
        // it with everything else, since a save sends the whole document.
        report(kind, { problem: isConflict(error) ? 'conflict' : 'unsaved', reload })
        break
      }
    }
    saving.current = false
  }, [store, kind, report, reload])

  const set = useCallback(
    (next: T | null | ((current: T | null) => T | null)) => {
      const value = typeof next === 'function' ? (next as (current: T | null) => T | null)(latest.current) : next
      latest.current = value
      setState({ status: 'ready', value })
      pending.current = value
      clearTimeout(timer.current)
      // No wait (the tests' store in memory): saved at once
      if (store.saveDelayMs === 0) void flush()
      else timer.current = setTimeout(() => void flush(), store.saveDelayMs)
    },
    [flush, store],
  )

  // Leaving (signing out, closing the business): what waits is saved now
  useEffect(
    () => () => {
      clearTimeout(timer.current)
      void flush()
    },
    [flush],
  )

  return [state, set, reload]
}
