// The hand-made schedule, shared by the app's pages (A21): the schedule page
// starts it, the tab "עריכה" changes it.
import { createContext, useContext } from 'react'
import type { HandMade } from './handMade.ts'

export interface HandMadeValue {
  /** null: there is none yet */
  handMade: HandMade | null
  /** A change: gets the current one (there is one), returns the new one */
  change: (update: (handMade: HandMade) => HandMade) => void
  /** Another one instead, or (null) none */
  replace: (handMade: HandMade | null) => void
}

export const HandMadeContext = createContext<HandMadeValue | null>(null)

export function useHandMade(): HandMadeValue {
  const value = useContext(HandMadeContext)
  if (!value) throw new Error('useHandMade must be used inside HandMadeProvider')
  return value
}
