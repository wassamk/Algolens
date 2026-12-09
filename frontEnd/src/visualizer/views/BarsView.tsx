import type { BarsState } from '../../engine/views'
import { markColor } from '../marks'

/** Pointer names drawn darker than the rest: the one the step turns on (binary search's mid, quick sort's pivot). */
const EMPHASISED = new Set(['mid', 'pivot'])

/** Stacking order: a larger value sits above a smaller one while they cross. */
const zFor = (value: number) => Math.max(1, Math.min(1000, Math.round(value) + 1))

function colorAt(i: number, state: BarsState, marks: Record<string, number[]> | undefined) {
  if (marks) {
    for (const [mark, positions] of Object.entries(marks)) {
      if (positions.includes(i)) return markColor[mark] ?? markColor.active
    }
  }
  if (i >= state.sortedFrom) return markColor.sorted
  return 'bg-viz-idle/45'
}

/**
 * Bar chart of an array. Height is proportional to the value; colour shows each bar's
 * role in the current step. When the state carries `ids`, bars are keyed by id and
 * slide to their new position, so a swap shows the two bars crossing at the same time.
 * A larger value is always drawn on top, so the bigger bar passes in front of the
 * smaller one (in both directions, also when scrubbing back).
 *
 * With `window`, only that range is laid out: bars outside it slide off the side they
 * are on and fade, while the rest widen to fill the space and rescale their height, so
 * the view zooms in on what is left. `split` draws dashed lines on both sides of one bar.
 */
export function BarsView({
  state,
  marks,
  className = 'h-48 sm:h-64',
  moveMs = 450,
}: {
  state: BarsState
  marks?: Record<string, number[]>
  className?: string
  /** How long a bar takes to slide to its new position. */
  moveMs?: number
}) {
  const n = state.values.length
  const from = state.window?.from ?? 0
  const to = state.window?.to ?? n - 1
  const empty = to < from
  const shown = Math.max(1, to - from + 1)
  const visible = empty ? [] : state.values.slice(from, to + 1)
  const max = Math.max(1, ...visible)
  const dense = shown > 10
  const slot = 100 / shown

  // Slot each bar sits in: inside the window counted from its start; before it, negative
  // (off the left edge); after it, past the last slot (off the right edge).
  const slotOf = (i: number) => (i < from ? i - from : i > to ? shown + (i - to - 1) : i - from)
  const inView = (i: number) => i >= from && i <= to

  // Pointer names at each index, for example ['low', 'mid'] (binary search). Null when the module draws none.
  const pointersAt = state.pointers
    ? (i: number) => Object.entries(state.pointers!).filter(([, at]) => at === i).map(([name]) => name)
    : null

  // Render bars in a fixed order (by id) and move them only with `transform`. If React
  // reordered the DOM nodes instead, the browser would cancel the moved bar's
  // transition and it would jump while the other one slides.
  const bars = state.values
    .map((v, i) => ({ v, i, id: state.ids?.[i] ?? i }))
    .sort((a, b) => a.id - b.id)

  const pointerText = state.pointers
    ? `; ${Object.entries(state.pointers)
        .filter(([, at]) => inView(at))
        .map(([name, at]) => `${name} at index ${at}`)
        .join(', ')}`
    : ''

  return (
    <div
      className={`relative overflow-hidden ${className}`}
      role="img"
      aria-label={empty ? 'No values left in range' : `Bars showing the values ${visible.join(', ')}${pointerText}`}
    >
      {bars.map(({ v, i, id }) => (
        <div
          key={id}
          className={`absolute inset-y-0 left-0 flex flex-col justify-end gap-1.5 transition-[transform,width,opacity] will-change-transform motion-reduce:transition-none ${
            dense ? 'px-0.5 sm:px-[0.1875rem]' : 'px-[0.1875rem] sm:px-[0.3125rem]'
          } ${inView(i) ? 'opacity-100' : 'opacity-0'}`}
          style={{
            width: `${slot}%`,
            // A percentage in translateX is relative to the bar's own width, which is one slot.
            transform: `translateX(${slotOf(i) * 100}%)`,
            zIndex: zFor(v),
            transitionDuration: `${moveMs}ms`,
            transitionTimingFunction: 'cubic-bezier(0.65, 0, 0.35, 1)',
          }}
          aria-hidden={inView(i) ? undefined : true}
        >
          {state.split === i && (
            <span
              className="pointer-events-none absolute inset-0 border-x-2 border-dashed border-viz-compare"
              aria-hidden="true"
            />
          )}
          <div
            className={`rounded-t-md transition-[height,background-color] duration-300 ease-out-quart motion-reduce:transition-none ${colorAt(i, state, marks)}`}
            style={{ height: `${Math.min(1, v / max) * 100}%` }}
          />
          <span className={`text-center font-mono text-muted tabular-nums ${dense ? 'text-[0.625rem] sm:text-caption' : 'text-caption'}`}>
            {v}
          </span>
          {pointersAt && (
            // Fixed height (room for three names) so the bars don't jump as pointers move.
            <span className="flex h-[3lh] flex-col items-center text-[0.625rem] leading-tight font-medium whitespace-nowrap sm:text-caption sm:leading-tight">
              {pointersAt(i).map((name) => (
                <span key={name} className={EMPHASISED.has(name) ? 'text-base-content' : 'text-muted'}>
                  {name}
                </span>
              ))}
            </span>
          )}
        </div>
      ))}

      {empty && (
        <p className="absolute inset-0 grid place-items-center text-small text-muted">Nothing left to search</p>
      )}
    </div>
  )
}
