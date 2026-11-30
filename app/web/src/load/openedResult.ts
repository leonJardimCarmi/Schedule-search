// The result file that is open, shared by every page (a React context):
// the header opens a file, and the pages show it.
import type { ResultCheck } from '@schedule-search/shared'
import { createContext, useContext } from 'react'

/** A file that was read, and what the check found in it (A8). */
export interface Opened {
  fileName: string
  check: ResultCheck
}

export interface OpenedResult {
  /** null until the first file is ready */
  opened: Opened | null
  openFile: (file: File) => Promise<void>
}

export const OpenedResultContext = createContext<OpenedResult | null>(null)

export function useOpenedResult(): OpenedResult {
  const value = useContext(OpenedResultContext)
  if (!value) throw new Error('useOpenedResult must be used inside OpenedResultProvider')
  return value
}
