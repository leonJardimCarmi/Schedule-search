import { readResult } from '@schedule-search/shared'
import { useEffect, useState, type ReactNode } from 'react'
import { BUILT_IN_NAME, loadBuiltInExample } from './builtInExample.ts'
import { OpenedResultContext, type Opened } from './openedResult.ts'

/** Holds the open file for the whole app. Opens the built-in example on the
 *  first render (A7); the header's button opens another one. */
export function OpenedResultProvider({ children }: { children: ReactNode }) {
  const [opened, setOpened] = useState<Opened | null>(null)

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

  return (
    <OpenedResultContext.Provider value={{ opened, openFile }}>{children}</OpenedResultContext.Provider>
  )
}
