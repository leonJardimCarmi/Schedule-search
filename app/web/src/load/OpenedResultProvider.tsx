import { readResult, type ScheduleSearchResult } from '@schedule-search/shared'
import { useState, type ReactNode } from 'react'
import { BUILT_IN_NAME, loadBuiltInExample } from './builtInExample.ts'
import type { InUse } from './inUse.ts'
import { OpenedResultContext, type Opened } from './openedResult.ts'

interface Props {
  /** The business's result in use, as saved (null: none yet) */
  inUse: InUse | null
  /** Saves it in the business's account (documents/, step 6.4) */
  save: (next: (current: InUse | null) => InUse | null) => void
  children: ReactNode
}

/**
 * The result in use, and the schedule chosen in it (A10, A11), from the
 * business's account. A new business has none: the main page offers to build
 * one, or to look at the café as an example, which is never saved (the
 * user's choice, 6.4). A file that cannot be read is shown with why, and is
 * not saved either.
 */
export function OpenedResultProvider({ inUse, save, children }: Props) {
  const [example, setExample] = useState<{ opened: Opened; chosen: number | null } | null>(null)
  const [unreadable, setUnreadable] = useState<Opened | null>(null)

  function adopt(fileName: string, result: ScheduleSearchResult) {
    setExample(null)
    setUnreadable(null)
    save(() => ({ fileName, result, chosenRank: null }))
  }

  async function openFile(file: File) {
    // The file is read here in the browser, and saved only if it is a result
    const check = readResult(await file.text())
    if (check.ok) adopt(file.name, check.result)
    else setUnreadable({ fileName: file.name, check })
  }

  async function showExample() {
    const check = await loadBuiltInExample()
    setUnreadable(null)
    setExample({ opened: { fileName: BUILT_IN_NAME, check }, chosen: null })
  }

  const saved: Opened | null = inUse && { fileName: inUse.fileName, check: { ok: true, result: inUse.result } }
  const opened = unreadable ?? example?.opened ?? saved
  const isExample = !unreadable && example !== null
  const chosen = isExample ? example.chosen : (inUse?.chosenRank ?? null)

  // A chosen rank that the result does not have falls back to the best one
  const ranks = opened?.check.ok ? opened.check.result.schedules.map((s) => s.rank) : []
  const chosenByManager = chosen !== null && ranks.includes(chosen)
  const chosenRank = chosenByManager ? chosen : 1

  function choose(rank: number) {
    if (isExample) setExample((current) => current && { ...current, chosen: rank })
    else if (!unreadable) save((current) => current && { ...current, chosenRank: rank })
  }

  return (
    <OpenedResultContext.Provider
      value={{
        opened,
        openFile,
        showResult: adopt,
        chosenRank,
        chosenByManager,
        choose,
        isExample,
        showExample,
        closeExample: () => setExample(null),
      }}
    >
      {children}
    </OpenedResultContext.Provider>
  )
}
