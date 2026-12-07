import { useEffect, useState, type ReactNode } from 'react'
import type { HandMade } from './handMade.ts'
import { HandMadeContext } from './handMadeContext.ts'
import { readHandMade, saveHandMade } from './handMadeStorage.ts'

/** Holds the hand-made schedule for the whole app, and saves every change in the browser (A21) */
export function HandMadeProvider({ children }: { children: ReactNode }) {
  const [handMade, setHandMade] = useState<HandMade | null>(readHandMade)
  useEffect(() => saveHandMade(handMade), [handMade])

  const value = {
    handMade,
    change: (update: (h: HandMade) => HandMade) => setHandMade((current) => (current ? update(current) : current)),
    replace: setHandMade,
  }
  return <HandMadeContext.Provider value={value}>{children}</HandMadeContext.Provider>
}
