// The check of a result file, made by Ajv from the contract's schema while
// the program runs: the server's way. In the site this file is replaced by
// the same check, written by Ajv ahead of time (web/ajvStandalone.ts, A24),
// since the site's Content Security Policy does not let text run as code.
import schema from '../../../contract/result.schema.json' with { type: 'json' }
import { newAjv } from './ajv.ts'
import type { ScheduleSearchResult } from './generated/result.ts'

export const validateResult = newAjv().compile<ScheduleSearchResult>(schema)
