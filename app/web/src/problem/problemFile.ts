// A problem file in and out of the browser (A18). Nothing is sent anywhere:
// the file is read here, and saved by the browser's download.
import type { SchemaError } from '@schedule-search/shared'
import type { Draft } from './draft.ts'

export type OpenedProblem =
  | { ok: true; draft: Draft }
  | { ok: false; kind: 'notJson' }
  | { ok: false; kind: 'invalid'; errors: SchemaError[] }

/**
 * Reads a problem file and checks it against problem.schema.json. The check
 * is loaded only now (import()), so the site does not carry the schema until
 * someone opens a problem.
 */
export async function readProblemFile(text: string): Promise<OpenedProblem> {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, kind: 'notJson' }
  }
  const { checkProblem } = await import('@schedule-search/shared/problem')
  const check = checkProblem(data)
  return check.ok ? { ok: true, draft: check.problem } : { ok: false, kind: 'invalid', errors: check.errors }
}

/** Saves the problem as a JSON file, through the browser's download */
export function downloadProblem(draft: Draft, fileName: string): void {
  downloadJson(draft, fileName)
}

/** Any JSON, as a file the browser downloads (a problem, a hand-made schedule) */
export function downloadJson(value: unknown, fileName: string): void {
  const blob = new Blob([JSON.stringify(value, null, 2) + '\n'], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}

/** The name a saved problem gets: the one it was opened from, or its period */
export function problemFileName(draft: Draft, fileName: string | null): string {
  return fileName ?? `problem_${draft.period.start}_${draft.period.end}.json`
}
