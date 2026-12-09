import type { AlgorithmModule } from '../../types.ts'
import type { TreeNode, TreeState } from '../../views.ts'

/*
 * Binary search tree with insert, search, delete (all three cases, using the inorder
 * successor) and the three depth-first traversals. Values are kept unique: inserting a
 * value that is already there changes nothing.
 * Pseudocode line numbers below match the `line` of each emitted step.
 */

const PSEUDOCODE = [
  'insert(node, v):', //                                          0
  '  if node is empty: put a new node with v here', //            1
  '  if v < node.value: insert(node.left, v)', //                 2
  '  else if v > node.value: insert(node.right, v)', //           3
  '  else: v is already in the tree', //                          4
  'search(node, v):', //                                          5
  '  if node is empty: not found', //                             6
  '  if v = node.value: found', //                                7
  '  if v < node.value: search(node.left, v)', //                 8
  '  else: search(node.right, v)', //                             9
  'delete(v): find the node like search', //                      10
  '  no children: remove the node', //                            11
  '  one child: put the child in its place', //                   12
  '  two children: s ← smallest in right subtree', //             13
  '    copy s into the node, delete s', //                        14
  'inorder(node):   left, visit, right', //                       15
  'preorder(node):  visit, left, right', //                       16
  'postorder(node): left, right, visit', //                       17
]

const MIN = 1
const MAX = 12
const VALUE_MAX = 99

export type BstOperation = 'build' | 'insert' | 'search' | 'delete' | 'inorder' | 'preorder' | 'postorder'
/** `values` are inserted in order to build the tree; then `op` runs (with `target` where it needs one). */
export type BstInput = { values: number[]; op: BstOperation; target?: number }

const OPERATIONS: { id: BstOperation; label: string; needsExtra: boolean }[] = [
  { id: 'build', label: 'Build (insert each value)', needsExtra: false },
  { id: 'insert', label: 'Insert', needsExtra: true },
  { id: 'search', label: 'Search', needsExtra: true },
  { id: 'delete', label: 'Delete', needsExtra: true },
  { id: 'inorder', label: 'Inorder traversal', needsExtra: false },
  { id: 'preorder', label: 'Preorder traversal', needsExtra: false },
  { id: 'postorder', label: 'Postorder traversal', needsExtra: false },
]
const needsTarget = (op: BstOperation) => OPERATIONS.find((o) => o.id === op)!.needsExtra

const parseNumber = (text: string) => {
  const v = Number(text.trim())
  return text.trim() !== '' && Number.isInteger(v) && v >= 1 && v <= VALUE_MAX ? v : null
}

/** Height (levels) of the tree you get by inserting `values` in order. */
function heightOf(values: number[]) {
  type N = { v: number; l?: N; r?: N }
  let root: N | undefined
  let height = 0
  for (const v of values) {
    let depth = 1
    if (!root) root = { v }
    else {
      let cur = root
      for (;;) {
        depth++
        if (v === cur.v) break
        const side = v < cur.v ? 'l' : 'r'
        const next = cur[side]
        if (!next) {
          cur[side] = { v }
          break
        }
        cur = next
      }
    }
    height = Math.max(height, depth)
  }
  return height
}

const BASE = [50, 30, 70, 20, 40, 60, 80, 35, 65]

export const binarySearchTree: AlgorithmModule<BstInput, TreeState, number[] | boolean> = {
  view: 'tree',
  meta: {
    slug: 'binary-search-tree',
    name: 'Binary search tree',
    course: 'dsa',
    guestAccess: false,
    courseName: 'Data Structures & Algorithms',
    topic: 'Data Structures',
    difficulty: 'INTERMEDIATE',
    summary:
      'A tree where every left subtree holds smaller values and every right subtree larger ones, so insert, search and delete follow a single path from the root.',
    description: [
      'A binary search tree (BST) stores values in nodes that have at most two children. It keeps one rule everywhere: every value in a node\'s left subtree is smaller than the node, and every value in its right subtree is larger. That rule lets you decide at each node whether to go left or right, the same way binary search halves a sorted list.',
      'Insert and search both walk down from the root, one comparison per level, until they find the value or reach an empty spot. Delete is the interesting one. A leaf can simply be removed, and a node with one child is replaced by that child. A node with two children is replaced by its inorder successor, the smallest value in its right subtree, which keeps the order rule intact.',
      'Every operation costs time proportional to the height of the tree. A balanced tree with n nodes has a height of about log₂ n, but inserting values in sorted order builds a tree that is just a long chain, and then operations take O(n). Self-balancing trees such as AVL and red-black trees fix this by rotating nodes as they go. An inorder traversal of any BST visits the values in sorted order.',
    ],
    howItWorks: [
      { title: 'Start at the root', body: 'Every operation begins at the top of the tree.' },
      { title: 'Compare and go left or right', body: 'If the value is smaller than the node, go to the left child; if larger, go to the right child. One comparison per level.' },
      { title: 'Insert at the empty spot', body: 'When the next child is missing, that is where a new value belongs. Search stops there with "not found".' },
      { title: 'Delete in three cases', body: 'Remove a leaf directly, replace a node that has one child with that child, or copy in the smallest value from the right subtree and delete that node instead.' },
      { title: 'Traverse', body: 'Inorder (left, node, right) lists the values in sorted order. Preorder visits a node before its children and postorder after them.' },
    ],
    complexity: { best: 'O(log n)', average: 'O(log n)', worst: 'O(n)', space: 'O(n)' },
    properties: [
      { label: 'Order rule', value: 'Left < node < right', hint: 'Holds at every node, which is what makes searching by comparison possible.' },
      { label: 'Height', value: 'log n to n', hint: 'About log₂ n when balanced; n when built from sorted values, which turns it into a chain.' },
      { label: 'Sorted output', value: 'Inorder', hint: 'An inorder traversal visits the values from smallest to largest.' },
      { label: 'Duplicates', value: 'Ignored', hint: 'This page keeps values unique: inserting a value that is already there changes nothing.' },
    ],
    pseudocode: PSEUDOCODE,
    legend: [
      { mark: 'current', label: 'Current node' },
      { mark: 'path', label: 'Path taken' },
      { mark: 'inserted', label: 'Found or added' },
      { mark: 'remove', label: 'Being removed' },
      { mark: 'successor', label: 'Successor' },
      { mark: 'visited', label: 'Visited' },
    ],
    metrics: [
      { key: 'comparisons', label: 'Comparisons' },
      { key: 'nodes', label: 'Nodes' },
      { key: 'height', label: 'Height' },
    ],
  },

  presets: [
    { id: 'build', label: 'Build', input: { values: [50, 30, 70, 20, 40, 60, 80], op: 'build' } },
    { id: 'search', label: 'Search', input: { values: BASE, op: 'search', target: 65 } },
    { id: 'insert', label: 'Insert', input: { values: BASE, op: 'insert', target: 45 } },
    { id: 'delete-leaf', label: 'Delete a leaf', input: { values: BASE, op: 'delete', target: 20 } },
    { id: 'delete-two', label: 'Delete (two children)', input: { values: BASE, op: 'delete', target: 30 } },
    { id: 'inorder', label: 'Inorder', input: { values: BASE, op: 'inorder' } },
    { id: 'preorder', label: 'Preorder', input: { values: BASE, op: 'preorder' } },
    { id: 'postorder', label: 'Postorder', input: { values: BASE, op: 'postorder' } },
  ],

  inputLimits: { min: MIN, max: MAX },

  choiceField: { label: 'Operation', options: OPERATIONS },
  extraField: { label: 'Value', placeholder: 'e.g. 45' },

  parseInput(text, extra = '', choice = 'build') {
    const op = OPERATIONS.find((o) => o.id === choice)?.id
    if (!op) return { ok: false, error: 'Pick an operation.' }
    const parts = text.split(/[\s,]+/).filter(Boolean)
    if (parts.length < MIN) return { ok: false, error: 'Enter at least one number to build the tree from.' }
    if (parts.length > MAX) return { ok: false, error: `Enter at most ${MAX} numbers.` }
    const values = parts.map(parseNumber)
    if (values.some((v) => v === null)) {
      return { ok: false, error: `Use whole numbers from 1 to ${VALUE_MAX}, separated by commas or spaces.` }
    }
    if (!needsTarget(op)) return { ok: true, input: { values: values as number[], op } }
    const target = parseNumber(extra)
    if (target === null) return { ok: false, error: `Enter a value to ${op}: a whole number from 1 to ${VALUE_MAX}.` }
    return { ok: true, input: { values: values as number[], op, target } }
  },

  formatInput: (input) => input.values.join(', '),
  formatExtra: (input) => (input.target === undefined ? '' : String(input.target)),
  formatChoice: (input) => input.op,

  randomInput(size) {
    const n = Math.max(MIN, Math.min(MAX, size))
    const pool = new Set<number>()
    while (pool.size < n) pool.add(5 + Math.floor(Math.random() * 90))
    const values = [...pool]
    const op = OPERATIONS[Math.floor(Math.random() * OPERATIONS.length)].id
    if (!needsTarget(op)) return { values, op }
    let target = values[Math.floor(Math.random() * n)]
    if (op === 'insert' || (op === 'search' && Math.random() < 0.3)) {
      do {
        target = 1 + Math.floor(Math.random() * VALUE_MAX)
      } while (op === 'insert' && pool.has(target))
    }
    return { values, op, target }
  },

  run({ values, op, target }, emit) {
    const nodes = new Map<number, TreeNode>()
    let root: number | null = null
    let nextId = 0
    let comparisons = 0
    const levels = Math.max(1, heightOf(op === 'insert' && target !== undefined ? [...values, target] : values))
    let probe: TreeState['probe']
    let output: TreeState['output']

    const heightFrom = (id: number | null): number => {
      if (id === null) return 0
      const node = nodes.get(id)!
      return 1 + Math.max(heightFrom(node.left), heightFrom(node.right))
    }
    const snap = (line: number | null, note: string, marks?: Record<string, number[]>) =>
      emit({
        state: {
          nodes: [...nodes.values()].map((n) => ({ ...n })),
          root,
          levels,
          probe: probe && { ...probe },
          output: output && { label: output.label, values: [...output.values] },
        },
        line,
        note,
        marks,
        metrics: { comparisons, nodes: nodes.size, height: heightFrom(root) },
      })
    const node = (id: number) => nodes.get(id)!
    const add = (v: number) => {
      const id = nextId++
      nodes.set(id, { id, value: v, left: null, right: null })
      return id
    }

    /** Inserts without emitting steps, to set up the tree for the other operations. */
    const insertQuietly = (v: number) => {
      if (root === null) return void (root = add(v))
      let cur = node(root)
      for (;;) {
        if (v === cur.value) return
        const side = v < cur.value ? 'left' : 'right'
        const next = cur[side]
        if (next === null) return void (cur[side] = add(v))
        cur = node(next)
      }
    }

    /** Walks down from the root comparing with v; returns the path and the node holding v (or null). */
    const walk = (v: number, lines: { equal: number; less: number; more: number }, verb: string) => {
      const path: number[] = []
      let cur = root
      while (cur !== null) {
        const n = node(cur)
        comparisons++
        probe = { value: v, at: cur }
        if (v === n.value) {
          snap(lines.equal, `${v} equals ${n.value}.`, { current: [cur], path })
          return { path, found: cur }
        }
        const goLeft = v < n.value
        const next = goLeft ? n.left : n.right
        snap(
          goLeft ? lines.less : lines.more,
          `${v} is ${goLeft ? 'smaller' : 'larger'} than ${n.value}, so ${verb} in the ${goLeft ? 'left' : 'right'} subtree${next === null ? ', which is empty' : ''}.`,
          { current: [cur], path },
        )
        path.push(cur)
        if (next === null) return { path, found: null, parent: cur, side: goLeft ? ('left' as const) : ('right' as const) }
        cur = next
      }
      return { path, found: null, parent: null, side: null }
    }

    /** Inserts v step by step; returns false when v was already there. */
    const insertAnimated = (v: number): boolean => {
      probe = { value: v, at: root }
      snap(0, root === null ? `Insert ${v}.` : `Insert ${v}: start at the root and compare on the way down.`, {})
      if (root === null) {
        root = add(v)
        probe = undefined
        snap(1, `The tree is empty, so ${v} becomes the root.`, { inserted: [root] })
        return true
      }
      const result = walk(v, { equal: 4, less: 2, more: 3 }, 'it belongs')
      if (result.found !== null) {
        probe = undefined
        snap(4, `${v} is already in the tree. A BST keeps each value once, so nothing changes.`, { inserted: [result.found], path: result.path })
        return false
      }
      const id = add(v)
      node(result.parent!)[result.side!] = id
      probe = undefined
      snap(1, `The ${result.side} spot under ${node(result.parent!).value} is empty, so ${v} goes there.`, { inserted: [id], path: result.path })
      return true
    }

    /** Points the parent of `id` (or the root) at `replacement`. */
    const relink = (parent: number | null, id: number, replacement: number | null) => {
      if (parent === null) root = replacement
      else if (node(parent).left === id) node(parent).left = replacement
      else node(parent).right = replacement
    }
    const parentOf = (id: number) => [...nodes.values()].find((n) => n.left === id || n.right === id)?.id ?? null

    const deleteAnimated = (v: number) => {
      probe = { value: v, at: root }
      snap(10, `Delete ${v}: first find it, comparing on the way down like a search.`, {})
      const { path, found } = walk(v, { equal: 10, less: 10, more: 10 }, 'it can only be')
      if (found === null) {
        probe = undefined
        snap(10, `Reached an empty spot: ${v} is not in the tree, so there is nothing to delete.`, { path })
        return false
      }
      probe = undefined
      const target = node(found)
      const parent = parentOf(found)
      const children = [target.left, target.right].filter((c): c is number => c !== null)

      if (children.length === 0) {
        snap(11, `${v} is a leaf (no children), so it can simply be removed.`, { remove: [found], path })
        relink(parent, found, null)
        nodes.delete(found)
        snap(11, `Removed ${v}.`, { path })
        return true
      }
      if (children.length === 1) {
        const child = children[0]
        snap(12, `${v} has one child, ${node(child).value}. That child takes its place.`, { remove: [found], successor: [child], path })
        relink(parent, found, child)
        nodes.delete(found)
        snap(12, `Removed ${v}; ${node(child).value} moved up into its place.`, { inserted: [child], path })
        return true
      }

      // Two children: the inorder successor is the leftmost node of the right subtree.
      let s = target.right!
      let sParent = found
      snap(13, `${v} has two children. Find its successor: go right once, then left as far as possible.`, { remove: [found], successor: [s], path })
      while (node(s).left !== null) {
        sParent = s
        s = node(s).left!
        snap(13, `Go left to ${node(s).value}.`, { remove: [found], successor: [s], path })
      }
      const sv = node(s).value
      snap(13, `${sv} is the smallest value in the right subtree, so it is the successor of ${v}.`, { remove: [found], successor: [s], path })
      target.value = sv
      snap(14, `Copy ${sv} into the node that held ${v}. The order rule still holds: everything left is smaller, everything right is larger.`, {
        inserted: [found],
        remove: [s],
      })
      relink(sParent, s, node(s).right)
      nodes.delete(s)
      snap(14, `Delete the old ${sv} node. It had no left child, so its right subtree (if any) moves up.`, { inserted: [found] })
      return true
    }

    const traverse = (order: 'inorder' | 'preorder' | 'postorder') => {
      const line = { inorder: 15, preorder: 16, postorder: 17 }[order]
      const visited: number[] = []
      output = { label: order[0].toUpperCase() + order.slice(1), values: [] }
      snap(line, `${output.label} traversal: ${{ inorder: 'left subtree, then the node, then the right subtree', preorder: 'the node first, then its left and right subtrees', postorder: 'both subtrees first, then the node' }[order]}.`, {})
      const visit = (id: number) => {
        visited.push(id)
        output!.values.push(node(id).value)
        snap(line, `Visit ${node(id).value} and write it out.`, { visited: visited.slice(0, -1), current: [id] })
      }
      const go = (id: number | null) => {
        if (id === null) return
        const n = node(id)
        if (order === 'preorder') visit(id)
        else snap(line, `At ${n.value}: ${order === 'inorder' ? 'go to the left subtree first' : 'visit both subtrees first'}.`, { visited: [...visited], path: [id] })
        go(n.left)
        if (order === 'inorder') visit(id)
        go(n.right)
        if (order === 'postorder') visit(id)
      }
      go(root)
      snap(line, `Done: ${output.values.join(', ')}.${order === 'inorder' ? ' Inorder always lists a BST in sorted order.' : ''}`, { visited })
      return output.values
    }

    // Set up: build the tree. The build is the operation itself for 'build'; otherwise it is shown in one step.
    if (op === 'build') {
      snap(null, `Build a tree by inserting ${values.length} ${values.length === 1 ? 'value' : 'values'} in the order given: ${values.join(', ')}.`)
      for (const v of values) insertAnimated(v)
      snap(null, `Built a tree of ${nodes.size} nodes and height ${heightFrom(root)} in ${comparisons} comparisons.`)
      return [...nodes.values()].map((n) => n.value)
    }

    values.forEach(insertQuietly)
    snap(null, `Here is the tree you get by inserting ${values.join(', ')} in that order.`)

    switch (op) {
      case 'insert': {
        const added = insertAnimated(target!)
        snap(null, `Done in ${comparisons} ${comparisons === 1 ? 'comparison' : 'comparisons'}: one per level walked.`)
        return added
      }
      case 'search': {
        probe = { value: target!, at: root }
        snap(5, `Search for ${target}: start at the root.`, {})
        const { path, found } = walk(target!, { equal: 7, less: 8, more: 9 }, 'it can only be')
        probe = undefined
        if (found !== null) snap(7, `Found ${target} after ${comparisons} ${comparisons === 1 ? 'comparison' : 'comparisons'}.`, { inserted: [found], path })
        else snap(6, `Reached an empty spot: ${target} is not in the tree. That took ${comparisons} ${comparisons === 1 ? 'comparison' : 'comparisons'}.`, { path })
        return found !== null
      }
      case 'delete': {
        const removed = deleteAnimated(target!)
        snap(null, removed ? `${target} is gone and the tree is still a valid BST.` : `The tree is unchanged.`)
        return removed
      }
      default:
        return traverse(op)
    }
  },
}
