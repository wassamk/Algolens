import type { TreeNode, TreeState } from '../../engine/views'
import { nodeColor } from '../marks'

/* Drawing units (the SVG scales to fit its box). */
const WIDTH = 1000
const TOP = 70
const LEVEL = 84
const R = 24
const EASE = 'cubic-bezier(0.65, 0, 0.35, 1)'

type Placed = { node: TreeNode; x: number; y: number }

/** Lays nodes out by inorder rank (x) and depth (y), so the drawing keeps BST order left to right. */
function layout(state: TreeState): Map<number, Placed> {
  const byId = new Map(state.nodes.map((n) => [n.id, n]))
  const order: { node: TreeNode; depth: number }[] = []
  const walk = (id: number | null, depth: number) => {
    const node = id === null ? undefined : byId.get(id)
    if (!node) return
    walk(node.left, depth + 1)
    order.push({ node, depth })
    walk(node.right, depth + 1)
  }
  walk(state.root, 0)
  const gap = WIDTH / Math.max(1, order.length)
  return new Map(order.map(({ node, depth }, rank) => [node.id, { node, x: gap * (rank + 0.5), y: TOP + depth * LEVEL }]))
}

function colorOf(id: number, marks: Record<string, number[]> | undefined) {
  if (marks) {
    for (const [mark, ids] of Object.entries(marks)) {
      if (ids.includes(id)) return nodeColor[mark] ?? nodeColor.current
    }
  }
  return { fill: 'fill-base-100 stroke-hairline-strong', text: 'fill-base-content' }
}

/**
 * A binary tree as circles and edges. Nodes and edges move with CSS transforms only, so
 * when the shape changes (a node is added or removed) everything slides to its new place.
 * Edges are a unit line that is translated, rotated and stretched, which keeps them
 * attached to their nodes while both move. A probe (the value being inserted or searched
 * for) travels beside the node it is compared with.
 */
export function TreeView({
  state,
  marks,
  className = 'h-48 sm:h-64',
  moveMs = 450,
}: {
  state: TreeState
  marks?: Record<string, number[]>
  className?: string
  moveMs?: number
}) {
  const placed = layout(state)
  const height = TOP + (Math.max(1, state.levels) - 1) * LEVEL + R + 24
  const motion = { transitionDuration: `${moveMs}ms`, transitionTimingFunction: EASE }

  const edges = [...placed.values()].flatMap(({ node, x, y }) =>
    [node.left, node.right].flatMap((childId) => {
      const child = childId === null ? undefined : placed.get(childId)
      if (!child) return []
      const dx = child.x - x
      const dy = child.y - y
      return [{ id: child.node.id, x, y, angle: Math.atan2(dy, dx), length: Math.hypot(dx, dy) }]
    }),
  )

  const probeAt = state.probe ? (state.probe.at === null ? undefined : placed.get(state.probe.at)) : undefined
  const probePos = state.probe
    ? probeAt
      ? // Up and to the right of the node, or to the left near the right edge.
        { x: probeAt.x > WIDTH - 110 ? probeAt.x - R - 66 : probeAt.x + R + 10, y: probeAt.y - R - 22 }
      : { x: WIDTH / 2 + R + 10, y: TOP - R - 22 }
    : null

  const values = [...placed.values()].map((p) => p.node.value)

  return (
    <div className={`flex flex-col ${className}`}>
      <svg
        viewBox={`0 0 ${WIDTH} ${height}`}
        className="min-h-0 w-full flex-1"
        role="img"
        aria-label={
          state.root === null
            ? 'An empty tree'
            : `Binary search tree with ${values.length} ${values.length === 1 ? 'node' : 'nodes'}: ${[...values].sort((a, b) => a - b).join(', ')}`
        }
      >
        {edges.map((e) => (
          <line
            key={e.id}
            x1={0}
            y1={0}
            x2={1}
            y2={0}
            vectorEffect="non-scaling-stroke"
            className="stroke-hairline-strong transition-transform motion-reduce:transition-none"
            strokeWidth={2}
            style={{ ...motion, transform: `translate(${e.x}px, ${e.y}px) rotate(${e.angle}rad) scaleX(${e.length})` }}
          />
        ))}

        {[...placed.values()].map(({ node, x, y }) => {
          const color = colorOf(node.id, marks)
          return (
            <g
              key={node.id}
              className="transition-transform motion-reduce:transition-none"
              style={{ ...motion, transform: `translate(${x}px, ${y}px)` }}
            >
              <g className="origin-center [transform-box:fill-box] motion-safe:animate-pop-in">
                <circle r={R} strokeWidth={3} className={`transition-colors duration-300 ${color.fill}`} />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  className={`font-mono text-[22px] font-medium tabular-nums transition-colors duration-300 ${color.text}`}
                >
                  {node.value}
                </text>
              </g>
            </g>
          )
        })}

        {state.probe && probePos && (
          <g
            className="transition-transform motion-reduce:transition-none"
            style={{ ...motion, transform: `translate(${probePos.x}px, ${probePos.y}px)` }}
            aria-hidden="true"
          >
            <rect x={0} y={0} width={56} height={34} rx={10} className="fill-neutral" />
            <text x={28} y={17} textAnchor="middle" dominantBaseline="central" className="fill-neutral-content font-mono text-[20px] font-semibold">
              {state.probe.value}
            </text>
          </g>
        )}

        {state.root === null && (
          <text x={WIDTH / 2} y={TOP + 10} textAnchor="middle" className="fill-subtle text-[22px]">
            Empty tree
          </text>
        )}
      </svg>

      {state.output && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-hairline pt-3">
          <span className="mr-1 text-caption font-medium text-muted">{state.output.label}</span>
          {state.output.values.length === 0 && <span className="text-caption text-subtle">nothing yet</span>}
          {state.output.values.map((v, i) => (
            <span key={i} className="rounded-field border border-viz-visited bg-viz-visited/15 px-2 py-0.5 font-mono text-small tabular-nums">
              {v}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
