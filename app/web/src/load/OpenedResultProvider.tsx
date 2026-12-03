import { readResult, type ScheduleSearchResult } from '@schedule-search/shared'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { BUILT_IN_NAME, loadBuiltInExample } from './builtInExample.ts'
import { readChosen, saveChosen } from './chosenSchedule.ts'
import { OpenedResultContext, type Opened } from './openedResult.ts'

/** Holds the open file for the whole app, and the schedule chosen in it.
 *  Opens the built-in example on the first render (A7); the header's button
 *  opens another one, and a search that ends opens its result (3.4). */
export function OpenedResultProvider({ children }: { children: ReactNode }) {
  const [opened, setOpened] = useState<Opened | null>(null)
  // Choices made in this session, by file name; they are also saved (A11)
  const [choices, setChoices] = useState<Record<string, number>>({})

  useEffect(() => {
    let cancelled = false
    loadBuiltInExample().then((check) => {
      if (!cancelled) setOpened((current) => current ?? { fileName: BUILT_IN_NAME, check })
    })
    return () => {
      cancelled = true
    }
  }, [])

  async function openFile(file: File) {
    // The file is read here in the browser; it is not sent anywhere
    setOpened({ fileName: file.name, check: readResult(await file.text()) })
  }

  function showResult(name: string, result: ScheduleSearchResult) {
    setOpened({ fileName: name, check: { ok: true, result } })
  }

  const fileName = opened?.fileName
  // This session's choice for the open file, or the one saved before
  const saved = useMemo(
    () => (fileName === undefined ? null : (choices[fileName] ?? readChosen(fileName))),
    [fileName, choices],
  )

  // A saved rank that this file does not have (a file opened again after
  // the engine made fewer schedules) falls back to the best one
  const ranks = opened?.check.ok ? opened.check.result.schedules.map((s) => s.rank) : []
  const chosenByManager = saved !== null && ranks.includes(saved)
  const chosenRank = chosenByManager ? saved : 1

  function choose(rank: number) {
    if (fileName === undefined) return
    saveChosen(fileName, rank)
    setChoices((current) => ({ ...current, [fileName]: rank }))
  }

  return (
    <OpenedResultContext.Provider value={{ opened, openFile, showResult, chosenRank, chosenByManager, choose }}>
      {children}
    </OpenedResultContext.Provider>
  )
}
