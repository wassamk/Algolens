/**
 * Colour for each mark name a module may emit (Step.marks), shared by every view and
 * by the legend. Colours come from the viz-* tokens in styles/tokens.css.
 * Unknown marks fall back to `active`.
 */
export const markColor: Record<string, string> = {
  current: 'bg-viz-active',
  compare: 'bg-viz-compare',
  swap: 'bg-viz-swap',
  sorted: 'bg-viz-done',
  active: 'bg-viz-active',
  visited: 'bg-viz-visited',
  // Searching: the middle being compared, the range still searched, what is ruled out, the hit.
  mid: 'bg-viz-compare',
  range: 'bg-viz-active/40',
  discarded: 'bg-viz-idle/15',
  found: 'bg-viz-done',
  // The part that is kept after a comparison; pulses (unless the user prefers reduced motion).
  blink: 'bg-viz-active motion-safe:animate-blink',
  // Trees: the path walked so far, a node being removed, the replacement found for it, a new node.
  path: 'bg-viz-active/30',
  remove: 'bg-viz-swap',
  successor: 'bg-viz-compare',
  inserted: 'bg-viz-done',
}

/** Box colours for the `cells` view, per mark name. Unknown marks fall back to `current`. */
export const cellColor: Record<string, string> = {
  current: 'border-viz-active bg-viz-active/15',
  compare: 'border-viz-compare bg-viz-compare/20',
  swap: 'border-viz-swap bg-viz-swap/15',
  sorted: 'border-viz-done bg-viz-done/15',
  visited: 'border-viz-visited bg-viz-visited/15',
}

/** Node fill and label colours for the `tree` view, per mark name. Unknown marks fall back to `current`. */
export const nodeColor: Record<string, { fill: string; text: string }> = {
  current: { fill: 'fill-viz-active stroke-viz-active', text: 'fill-white' },
  path: { fill: 'fill-viz-active/15 stroke-viz-active', text: 'fill-base-content' },
  found: { fill: 'fill-viz-done stroke-viz-done', text: 'fill-white' },
  inserted: { fill: 'fill-viz-done stroke-viz-done', text: 'fill-white' },
  remove: { fill: 'fill-viz-swap stroke-viz-swap', text: 'fill-white' },
  successor: { fill: 'fill-viz-compare stroke-viz-compare', text: 'fill-white' },
  visited: { fill: 'fill-viz-visited/20 stroke-viz-visited', text: 'fill-base-content' },
}
