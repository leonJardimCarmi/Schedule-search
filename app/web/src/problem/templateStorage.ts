// The manager's week template, kept in the browser (A18) until it moves to
// the manager's account (stage 6). As draftStorage.ts: in try/catch, and
// what cannot be trusted is ignored.
import { isTemplateShaped, type WeekTemplate } from './template.ts'

const KEY = 'schedule-search:week-template'

export function readTemplate(): WeekTemplate | null {
  try {
    const text = window.localStorage.getItem(KEY)
    if (text === null) return null
    const value: unknown = JSON.parse(text)
    return isTemplateShaped(value) ? value : null
  } catch {
    return null
  }
}

export function saveTemplate(template: WeekTemplate): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(template))
  } catch {
    // Not saved: it holds until the page is closed
  }
}
