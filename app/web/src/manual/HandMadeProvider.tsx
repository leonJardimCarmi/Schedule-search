import type { ReactNode } from 'react'
import type { HandMade } from './handMade.ts'
import { HandMadeContext } from './handMadeContext.ts'

interface Props {
  /** The business's hand-made schedule, as saved (null: none) */
  handMade: HandMade | null
  /** Saves a change in the business's account (documents/, step 6.4); null deletes it */
  save: (next: (current: HandMade | null) => HandMade | null) => void
  children: ReactNode
}

/** Holds the hand-made schedule for the whole app (A21), saved in the business's account */
export function HandMadeProvider({ handMade, save, children }: Props) {
  const value = {
    handMade,
    change: (update: (h: HandMade) => HandMade) => save((current) => (current ? update(current) : current)),
    replace: (next: HandMade | null) => save(() => next),
  }
  return <HandMadeContext.Provider value={value}>{children}</HandMadeContext.Provider>
}
