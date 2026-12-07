// What a drag does (5.3, A21), apart from how it is dragged, so it is
// tested without a pointer. A person comes from a shift or from the list of
// employees, and goes to a shift or to "remove".
import { assign, move, unassign, type HandMade } from './handMade.ts'

/** Where a dragged person comes from */
export type DragSource = { from: 'shift'; shift: string; employee: number } | { from: 'list'; employee: number }
/** Where it is dropped */
export type DropTarget = { to: 'shift'; shift: string } | { to: 'remove' }

export function applyDrop(handMade: HandMade, source: DragSource, target: DropTarget | null): HandMade {
  if (!target) return handMade // dropped outside: nothing changes
  if (target.to === 'remove')
    return source.from === 'shift' ? unassign(handMade, source.shift, source.employee) : handMade
  return source.from === 'shift'
    ? move(handMade, source.shift, target.shift, source.employee)
    : assign(handMade, target.shift, source.employee)
}
