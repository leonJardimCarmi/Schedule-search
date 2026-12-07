// A hand-made schedule in and out of the browser, as the engine's own file
// (schedule.schema.json, D51: --save writes it, --check reads it). Read here,
// and saved by the browser's download, as problemFile.ts does for problems.
import type { SchemaError } from '@schedule-search/shared'
import type { Draft } from '../problem/draft.ts'
import { downloadJson } from '../problem/problemFile.ts'
import { toScheduleFile, type HandMade } from './handMade.ts'

export type OpenedSchedule =
  | { ok: true; handMade: HandMade }
  | { ok: false; kind: 'notJson' }
  | { ok: false; kind: 'invalid'; errors: SchemaError[] }
  /** Employees by a name the problem does not have */
  | { ok: false; kind: 'unknownNames'; names: string[] }

/**
 * Reads a schedule file. Employees may be written by id or by full name
 * (D51); names become ids by the problem's employees, so the rest of the
 * app knows only ids.
 */
export async function readScheduleFile(text: string, fileName: string, draft: Draft): Promise<OpenedSchedule> {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, kind: 'notJson' }
  }
  const { checkScheduleFile } = await import('@schedule-search/shared/problem')
  const check = checkScheduleFile(data)
  if (!check.ok) return { ok: false, kind: 'invalid', errors: check.errors }

  const byName = new Map(draft.employees.map((e) => [e.name, e.id]))
  const unknown = new Set<string>()
  const assignments = Object.fromEntries(
    Object.entries(check.schedule.assignments).map(([shift, staff]) => [
      shift,
      staff.flatMap((who) => {
        if (typeof who === 'number') return [who]
        const id = byName.get(who)
        if (id === undefined) unknown.add(who)
        return id === undefined ? [] : [id]
      }),
    ]),
  )
  if (unknown.size > 0) return { ok: false, kind: 'unknownNames', names: [...unknown] }
  return { ok: true, handMade: { assignments, from: null, fileName } }
}

/** Saves the schedule as the engine's file, through the browser's download */
export function downloadSchedule(draft: Draft, handMade: HandMade, fileName: string): void {
  downloadJson(toScheduleFile(draft, handMade), fileName)
}
