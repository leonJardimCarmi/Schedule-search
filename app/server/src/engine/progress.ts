// Reads one line of the engine's stderr. With --progress, the lines that
// start with "{" are progress events; every other line is plain text (a
// warning or an error, which is also in the result's diagnostics).
import { PROGRESS_EVENTS, type ProgressEvent } from '@schedule-search/shared'

/** The event on this line, or null if the line is not a progress event. */
export function parseProgressLine(line: string): ProgressEvent | null {
  if (!line.startsWith('{')) return null
  let value: unknown
  try {
    value = JSON.parse(line)
  } catch {
    return null
  }
  if (typeof value !== 'object' || value === null) return null
  const event = (value as { event?: unknown }).event
  // An event this app does not know yet (a newer engine) is skipped, not an error.
  if (!PROGRESS_EVENTS.includes(event as ProgressEvent['event'])) return null
  return value as ProgressEvent
}
