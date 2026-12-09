import type { CellsState } from '../../engine/views'
import { cellColor } from '../marks'

/**
 * Labelled rows of boxes, top to bottom, for algorithms that work on more than one array
 * (counting sort's input, counts and output). A box's colour comes from its row's marks;
 * an empty box (null) is drawn dashed. Wide rows scroll sideways instead of shrinking.
 */
export function CellsView({ state, className = 'h-48 sm:h-64' }: { state: CellsState; className?: string }) {
  return (
    <div className={`flex flex-col justify-center gap-5 overflow-x-auto ${className}`}>
      {state.rows.map((row) => (
        <div key={row.id} className="flex items-start gap-3">
          <p className="w-16 shrink-0 pt-2.5 text-caption font-medium text-muted sm:w-20">{row.label}</p>
          <ol className="flex gap-1 sm:gap-1.5" aria-label={`${row.label}: ${row.cells.map((c) => c ?? 'empty').join(', ')}`}>
            {row.cells.map((value, i) => {
              const mark = row.marks?.[i]
              const color = mark
                ? (cellColor[mark] ?? cellColor.current)
                : value === null
                  ? 'border-dashed border-hairline-strong bg-transparent'
                  : 'border-hairline-strong bg-base-100'
              return (
                <li key={i} className="flex flex-col items-center gap-1">
                  <span
                    className={`grid size-8 place-items-center rounded-field border-2 font-mono text-small tabular-nums transition-colors duration-300 motion-reduce:transition-none sm:size-10 ${color}`}
                  >
                    {value ?? ''}
                  </span>
                  <span className="font-mono text-[0.625rem] text-subtle tabular-nums sm:text-caption">
                    {row.indexLabels?.[i] ?? i}
                  </span>
                </li>
              )
            })}
          </ol>
        </div>
      ))}
    </div>
  )
}
