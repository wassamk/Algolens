import { Logo } from '../layout/Logo'

/*
 * Left half of the auth card: the wordmark, the motto and an unlabelled binary search
 * tree, so the page says what AlgoLens is without extra copy.
 * The tree is decorative only and hidden from assistive tech.
 */

type Node = { x: number; y: number }

// Node positions in the SVG viewBox (0 0 320 230). Parent index is null for the root.
const NODES: (Node & { parent: number | null })[] = [
  { x: 160, y: 24, parent: null }, // 0 root
  { x: 84, y: 88, parent: 0 }, // 1
  { x: 236, y: 88, parent: 0 }, // 2
  { x: 42, y: 152, parent: 1 }, // 3
  { x: 126, y: 152, parent: 1 }, // 4
  { x: 194, y: 152, parent: 2 }, // 5
  { x: 278, y: 152, parent: 2 }, // 6
  { x: 104, y: 206, parent: 4 }, // 7
  { x: 148, y: 206, parent: 4 }, // 8
  { x: 256, y: 206, parent: 6 }, // 9
]

const R = 13

export function BrandPanel() {
  return (
    <div className="relative flex flex-col justify-between gap-8 overflow-hidden bg-neutral p-8 text-neutral-content sm:p-10">
      {/* Faint grid, like graph paper behind the tree */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.06] bg-[linear-gradient(currentColor_1px,transparent_1px),linear-gradient(90deg,currentColor_1px,transparent_1px)] bg-size-[2rem_2rem]"
      />

      <Logo className="relative self-start" />

      <p className="relative font-serif text-h2 text-balance">See every step, not just the answer.</p>

      <svg viewBox="0 0 320 230" aria-hidden="true" className="relative hidden w-full md:block">
        <g className="stroke-neutral-content/35" strokeWidth="1.5">
          {NODES.map((n, i) => {
            if (n.parent === null) return null
            const p = NODES[n.parent]
            return <line key={i} x1={p.x} y1={p.y} x2={n.x} y2={n.y} />
          })}
        </g>
        <g className="fill-neutral stroke-neutral-content/70" strokeWidth="1.5">
          {NODES.map((n, i) => (
            <circle key={i} cx={n.x} cy={n.y} r={R} />
          ))}
        </g>
      </svg>
    </div>
  )
}
