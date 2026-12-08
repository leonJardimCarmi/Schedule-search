// The result in use, shared by every page (a React context): the header
// opens a file, a search or a hand-made schedule gives one, and the pages
// show it. Also the schedule chosen for use in it (A10, A11). Both are the
// business's, kept in its account (step 6.4).
import type { ResultCheck, ScheduleSearchResult } from '@schedule-search/shared'
import { createContext, useContext } from 'react'

/** A file that was read, and what the check found in it (A8). */
export interface Opened {
  fileName: string
  check: ResultCheck
}

export interface OpenedResult {
  /** null: the business has no result yet, and no example is shown */
  opened: Opened | null
  /** The café, shown as an example only: not the business's, and not saved (6.4) */
  isExample: boolean
  showExample: () => Promise<void>
  closeExample: () => void
  openFile: (file: File) => Promise<void>
  /** Opens a result that is already checked, such as one the server sent (3.4) */
  showResult: (name: string, result: ScheduleSearchResult) => void
  /** The rank of the schedule chosen for use; 1 (the best) until one is
   *  chosen, or when the saved one is not in this file */
  chosenRank: number
  /** Whether the manager chose it, or it is the best one by default */
  chosenByManager: boolean
  choose: (rank: number) => void
}

export const OpenedResultContext = createContext<OpenedResult | null>(null)

export function useOpenedResult(): OpenedResult {
  const value = useContext(OpenedResultContext)
  if (!value) throw new Error('useOpenedResult must be used inside OpenedResultProvider')
  return value
}
