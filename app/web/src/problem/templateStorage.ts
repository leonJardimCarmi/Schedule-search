// The manager's week template: in the business's account since step 6.4,
// and before that in the browser (A18), from where it can be moved once
// (6.4c). As draftStorage.ts: what cannot be trusted is ignored.
import { isTemplateShaped, type WeekTemplate } from './template.ts'

const KEY = 'schedule-search:week-template'

export function readTemplate(): WeekTemplate | null {
  try {
    const text = window.localStorage.getItem(KEY)
    if (text === null) return null
    return asTemplate(JSON.parse(text))
  } catch {
    return null
  }
}

/** The template, if the value has its shape */
export function asTemplate(value: unknown): WeekTemplate | null {
  return isTemplateShaped(value) ? value : null
}

export function saveTemplate(template: WeekTemplate): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(template))
  } catch {
    // Not saved: it holds until the page is closed
  }
}
