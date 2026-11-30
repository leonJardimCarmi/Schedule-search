// The example that opens with the app (A7): the café, the contract's main
// example (D65). Imported on demand, so the 200 KB file is a separate chunk
// that does not slow the first page down.
import { checkResult, type ResultCheck } from '@schedule-search/shared'

export const BUILT_IN_NAME = 'cafe_december.result.json'

export async function loadBuiltInExample(): Promise<ResultCheck> {
  const file = await import('../../../../contract/examples/cafe_december.result.json')
  return checkResult(file.default)
}
