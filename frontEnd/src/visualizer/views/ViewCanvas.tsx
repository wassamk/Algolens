import type { Step, ViewKind } from '../../engine/types'
import type { BarsState, CellsState, TreeState } from '../../engine/views'
import { BarsView } from './BarsView'
import { CellsView } from './CellsView'
import { TreeView } from './TreeView'

/**
 * Draws one step with the view its module declares. The module guarantees the state
 * matches the view kind (see engine/views.ts), so the casts here are the one place the
 * player trusts that contract.
 */
export function ViewCanvas({
  view,
  step,
  moveMs,
  className,
}: {
  view: ViewKind
  step: Step<unknown>
  moveMs: number
  className: string
}) {
  switch (view) {
    case 'bars':
      return <BarsView state={step.state as BarsState} marks={step.marks} moveMs={moveMs} className={className} />
    case 'cells':
      return <CellsView state={step.state as CellsState} className={className} />
    case 'tree':
      return <TreeView state={step.state as TreeState} marks={step.marks} moveMs={moveMs} className={className} />
  }
}
