// The whole check before a search (A20): the tabs' checks, and the schema
// under them. The schema's check is loaded the first time it is needed
// (as in problemFile.ts), so the site does not carry it until then.
import type { SchemaError } from '@schedule-search/shared'
import { useEffect, useMemo, useState } from 'react'
import { draftIssues, schemaIssues, type Issue } from './checkDraft.ts'
import type { Draft } from './draft.ts'

type CheckProblem = (data: unknown) => { ok: true } | { ok: false; errors: SchemaError[] }

/** The issues of the problem; null until the schema's check has loaded */
export function useProblemCheck(draft: Draft): Issue[] | null {
  const [check, setCheck] = useState<CheckProblem | null>(null)
  useEffect(() => {
    let alive = true
    void import('@schedule-search/shared/problem').then((module) => {
      if (alive) setCheck(() => module.checkProblem)
    })
    return () => {
      alive = false
    }
  }, [])

  return useMemo(() => {
    if (!check) return null
    const issues = draftIssues(draft)
    const result = check(draft)
    const errors = issues.filter((i) => i.severity === 'error').length
    return result.ok ? issues : [...issues, ...schemaIssues(result.errors, errors)]
  }, [check, draft])
}
