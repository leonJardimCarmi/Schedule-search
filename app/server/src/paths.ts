// Where things are, from this file's own place in the repository, so the
// server works the same whichever folder it was started from.
import { fileURLToPath } from 'node:url'

/** The repository's root folder: app/server/src -> three levels up */
export const repoRoot = fileURLToPath(new URL('../../../', import.meta.url))
