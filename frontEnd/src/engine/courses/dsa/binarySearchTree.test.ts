import { describe, expect, it } from 'vitest'
import { collect } from '../../collect'
import type { TreeState } from '../../views'
import { binarySearchTree, type BstInput } from './binarySearchTree'

const run = (input: BstInput) => collect(binarySearchTree, input)
const BASE = [50, 30, 70, 20, 40, 60, 80, 35, 65]

/** Inorder values of a tree state, and whether every node keeps left < node < right. */
function inspect(state: TreeState) {
  const byId = new Map(state.nodes.map((n) => [n.id, n]))
  const values: number[] = []
  let valid = true
  const walk = (id: number | null, lo: number, hi: number) => {
    if (id === null) return
    const n = byId.get(id)!
    if (!(n.value > lo && n.value < hi)) valid = false
    walk(n.left, lo, n.value)
    values.push(n.value)
    walk(n.right, n.value, hi)
  }
  walk(state.root, -Infinity, Infinity)
  return { values, valid, reachable: values.length === state.nodes.length }
}

describe('binary search tree module', () => {
  it.each(binarySearchTree.presets.map((p) => [p.label, p.input] as const))('runs the "%s" example and keeps a valid BST', (_label, input) => {
    const trace = run(input)
    expect(trace.truncated).toBe(false)
    for (const step of trace.steps) {
      const { valid, reachable } = inspect(step.state)
      // The one step where the successor's value has been copied up, but its old node is not yet removed, holds it twice.
      const copying = step.line === 14 && step.note.startsWith('Copy')
      expect(valid || copying).toBe(true)
      expect(reachable).toBe(true)
    }
  })

  it('builds a tree whose inorder order is sorted, ignoring duplicates', () => {
    const last = run({ values: [5, 3, 8, 3, 1], op: 'build' }).steps.at(-1)!
    expect(inspect(last.state).values).toEqual([1, 3, 5, 8])
  })

  it('searches with one comparison per level', () => {
    const found = run({ values: BASE, op: 'search', target: 65 })
    expect(found.result).toBe(true)
    expect(found.steps.at(-1)?.metrics?.comparisons).toBe(4) // 50 → 70 → 60 → 65
    const missing = run({ values: BASE, op: 'search', target: 45 })
    expect(missing.result).toBe(false)
  })

  it('inserts at the empty spot it walks to', () => {
    const trace = run({ values: BASE, op: 'insert', target: 45 })
    expect(trace.result).toBe(true)
    expect(inspect(trace.steps.at(-1)!.state).values).toEqual([20, 30, 35, 40, 45, 50, 60, 65, 70, 80])
    expect(run({ values: BASE, op: 'insert', target: 40 }).result).toBe(false)
  })

  it.each([
    ['a leaf', 20],
    ['a node with one child', 40],
    ['a node with two children', 30],
    ['the root', 50],
  ])('deletes %s', (_case, target) => {
    const trace = run({ values: BASE, op: 'delete', target })
    expect(trace.result).toBe(true)
    expect(inspect(trace.steps.at(-1)!.state).values).toEqual([...BASE].filter((v) => v !== target).sort((a, b) => a - b))
  })

  it('uses the inorder successor for two children', () => {
    const steps = run({ values: BASE, op: 'delete', target: 30 }).steps
    expect(steps.some((s) => s.line === 14 && s.note.startsWith('Copy 35'))).toBe(true)
  })

  it('leaves the tree alone when deleting a missing value', () => {
    const trace = run({ values: BASE, op: 'delete', target: 99 })
    expect(trace.result).toBe(false)
    expect(trace.steps.at(-1)!.state.nodes).toHaveLength(BASE.length)
  })

  it.each([
    ['inorder', [20, 30, 35, 40, 50, 60, 65, 70, 80]],
    ['preorder', [50, 30, 20, 40, 35, 70, 60, 65, 80]],
    ['postorder', [20, 35, 40, 30, 65, 60, 80, 70, 50]],
  ] as const)('walks the tree %s', (op, expected) => {
    const trace = run({ values: BASE, op })
    expect(trace.result).toEqual(expected)
    expect(trace.steps.at(-1)!.state.output?.values).toEqual(expected)
  })

  it('reserves room for the tallest the tree gets', () => {
    const trace = run({ values: [1, 2, 3], op: 'insert', target: 4 })
    for (const step of trace.steps) expect(step.state.levels).toBe(4)
  })

  it('validates custom input and only asks for a value when the operation needs one', () => {
    expect(binarySearchTree.parseInput('5 3 8', '', 'inorder')).toEqual({ ok: true, input: { values: [5, 3, 8], op: 'inorder' } })
    expect(binarySearchTree.parseInput('5 3 8', '3', 'delete')).toEqual({ ok: true, input: { values: [5, 3, 8], op: 'delete', target: 3 } })
    expect(binarySearchTree.parseInput('5 3 8', '', 'search')).toMatchObject({ ok: false })
    expect(binarySearchTree.parseInput('', '', 'build')).toMatchObject({ ok: false })
    expect(binarySearchTree.parseInput('5 3 8', '', 'rotate')).toMatchObject({ ok: false })
  })

  it('makes random inputs that round-trip through the input fields', () => {
    for (let k = 0; k < 30; k++) {
      const input = binarySearchTree.randomInput(8)
      const parsed = binarySearchTree.parseInput(
        binarySearchTree.formatInput(input),
        binarySearchTree.formatExtra!(input),
        binarySearchTree.formatChoice!(input),
      )
      expect(parsed).toEqual({ ok: true, input })
      expect(run(input).truncated).toBe(false)
    }
  })

  it('points every step at a real pseudocode line', () => {
    for (const preset of binarySearchTree.presets) {
      for (const step of run(preset.input).steps) {
        if (step.line !== null) expect(step.line).toBeLessThan(binarySearchTree.meta.pseudocode.length)
      }
    }
  })
})
