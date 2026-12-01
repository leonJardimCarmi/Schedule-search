// The schedule the manager chose to use, kept in the browser (A11) until
// there is a server: one entry per file name in localStorage. Every access
// is in try/catch: storage can throw (private browsing, storage turned off),
// and then the choice lives only until the page is closed.

const keyOf = (fileName: string) => `schedule-search:chosen:${fileName}`

/** The rank saved for this file, or null when none (or it cannot be read). */
export function readChosen(fileName: string): number | null {
  try {
    const value = window.localStorage.getItem(keyOf(fileName))
    if (value === null) return null
    const rank = Number(value)
    return Number.isInteger(rank) && rank >= 1 ? rank : null
  } catch {
    return null
  }
}

export function saveChosen(fileName: string, rank: number): void {
  try {
    window.localStorage.setItem(keyOf(fileName), String(rank))
  } catch {
    // Not saved: the choice still holds until the page is closed
  }
}
