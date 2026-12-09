import type { AlgorithmModule } from '../../types.ts'
import type { BarsState } from '../../views.ts'

/*
 * Heap sort with a max-heap kept in the array itself: the children of index i sit at
 * 2i + 1 and 2i + 2. The build phase sifts down every parent from the last one to the
 * root; the extract phase swaps the root to the end of the heap and sifts the new root down.
 * The sorted part is the suffix from `sortedFrom` on, which is exactly where the heap ends.
 * Pseudocode line numbers below match the `line` of each emitted step.
 */

const PSEUDOCODE = [
  'for i ← ⌊n / 2⌋ − 1 down to 0', //                          0
  '  siftDown(i, n)', //                                          1
  'for end ← n − 1 down to 1', //                                 2
  '  swap A[0] and A[end]', //                                    3
  '  siftDown(0, end)', //                                        4
  'return A', //                                                  5
  'siftDown(i, size):', //                                        6
  '  while 2i + 1 < size', //                                     7
  '    largest ← index of the max of A[i], A[2i + 1], A[2i + 2]', // 8
  '    if largest = i: stop', //                                  9
  '    swap A[i] and A[largest], then i ← largest', //            10
]

const MIN = 2
const MAX = 16
const VALUE_MAX = 99

export const heapSort: AlgorithmModule<number[], BarsState, number[]> = {
  view: 'bars',
  meta: {
    slug: 'heap-sort',
    name: 'Heap sort',
    course: 'dsa',
    guestAccess: false,
    courseName: 'Data Structures & Algorithms',
    topic: 'Sorting',
    difficulty: 'INTERMEDIATE',
    summary:
      'Arranges the list into a max-heap, then keeps moving the largest value at the root to the end and repairing the heap behind it.',
    description: [
      'Heap sort uses a max-heap: a binary tree in which every parent is at least as large as its children, so the largest value always sits at the root. The tree is not stored separately. It lives inside the array itself: the root is at index 0, and the children of the value at index i are at 2i + 1 and 2i + 2. Reading the array left to right walks the tree level by level.',
      'The first phase builds the heap. Every parent, from the last one back to the root, is sifted down: it swaps with its larger child until both of its children are smaller. The second phase extracts: the root, the largest value left, swaps with the last value of the heap, the heap shrinks by one, and the new root is sifted down to restore the heap. The sorted part grows from the right, one value per round.',
      'Heap sort always takes O(n log n) time, whatever the input looks like, and needs no extra array. It is not stable, and its jumps across the array make it slower in practice than a good quicksort, but its worst case is guaranteed, which is why some libraries fall back on it when quicksort runs badly.',
    ],
    howItWorks: [
      {
        title: 'Build the heap',
        body: 'Starting at the last parent, index ⌊n / 2⌋ − 1, and working back to the root, sift each parent down. Afterwards every parent is at least as large as its children, so the largest value is at index 0.',
      },
      {
        title: 'Swap the root to the end',
        body: 'Swap the root, the largest value in the heap, with the last value of the heap. The largest value is now in its final place.',
      },
      {
        title: 'Shrink the heap',
        body: 'Treat that last position as sorted and leave it out of the heap from now on. The heap is one value smaller.',
      },
      {
        title: 'Sift the new root down',
        body: 'The value that came to the root is probably too small for it. Compare it with its children at 2i + 1 and 2i + 2 and swap it with the larger one, until neither child is larger or it has no children left.',
      },
      {
        title: 'Repeat',
        body: 'Swap the root to the end again and sift down, until only one value is left in the heap. Then the whole list is sorted.',
      },
    ],
    complexity: { best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n log n)', space: 'O(1)' },
    properties: [
      { label: 'Stable', value: 'No', hint: 'Swapping the root to the end can jump a value past an equal one, so equal values may change order.' },
      { label: 'In place', value: 'Yes', hint: 'The heap is stored in the list itself, so it needs no extra array.' },
      { label: 'Adaptive', value: 'No', hint: 'It builds and empties the whole heap even when the list is already sorted.' },
      { label: 'Method', value: 'Selection with a heap', hint: 'Like selection sort it picks the largest value each round, but the heap finds it in O(log n) instead of O(n).' },
    ],
    pseudocode: PSEUDOCODE,
    legend: [
      { mark: 'current', label: 'Parent being sifted down' },
      { mark: 'compare', label: 'Its children' },
      { mark: 'swap', label: 'Swapping' },
      { mark: 'sorted', label: 'In final place' },
    ],
    metrics: [
      { key: 'heap', label: 'Heap size' },
      { key: 'comparisons', label: 'Comparisons' },
      { key: 'swaps', label: 'Swaps' },
    ],
  },

  presets: [
    { id: 'random', label: 'Random', input: [34, 12, 52, 8, 41, 27, 60, 19] },
    { id: 'nearly-sorted', label: 'Nearly sorted', input: [5, 12, 18, 16, 27, 33, 41, 58] },
    { id: 'reversed', label: 'Reversed', input: [64, 55, 47, 38, 29, 21, 13, 6] },
    { id: 'sorted', label: 'Already sorted', input: [7, 14, 22, 30, 39, 46, 53, 61] },
    { id: 'duplicates', label: 'With duplicates', input: [23, 9, 23, 41, 9, 32, 41, 15] },
  ],

  inputLimits: { min: MIN, max: MAX },

  parseInput(text) {
    const parts = text.split(/[\s,]+/).filter(Boolean)
    if (parts.length < MIN) return { ok: false, error: `Enter at least ${MIN} numbers.` }
    if (parts.length > MAX) return { ok: false, error: `Enter at most ${MAX} numbers.` }
    const values = parts.map(Number)
    if (values.some((v) => !Number.isInteger(v) || v < 1 || v > VALUE_MAX)) {
      return { ok: false, error: `Use whole numbers from 1 to ${VALUE_MAX}, separated by commas or spaces.` }
    }
    return { ok: true, input: values }
  },

  formatInput: (input) => input.join(', '),

  randomInput(size) {
    const n = Math.max(MIN, Math.min(MAX, size))
    return Array.from({ length: n }, () => 5 + Math.floor(Math.random() * 60))
  },

  run(input, emit) {
    const a = [...input]
    const n = a.length
    // ids[k] is the original position of the value now at k, so the view can follow each bar as it moves.
    const ids = a.map((_, k) => k)
    let comparisons = 0
    let swaps = 0
    let heap = n
    let sortedFrom = n
    const snap = (line: number | null, note: string, marks?: Record<string, number[]>, pointers: Record<string, number> = {}) =>
      emit({
        // Pointers are always set (even when empty) so the bars keep room for their labels and don't jump.
        state: { values: [...a], ids: [...ids], sortedFrom, pointers },
        line,
        note,
        marks,
        metrics: { heap, comparisons, swaps },
      })

    const swap = (x: number, y: number) => {
      ;[a[x], a[y]] = [a[y], a[x]]
      ;[ids[x], ids[y]] = [ids[y], ids[x]]
      swaps++
    }

    // Sifts the value at i down a heap of `size` values (indexes 0..size − 1).
    const siftDown = (start: number, size: number) => {
      let i = start
      for (;;) {
        const l = 2 * i + 1
        const r = 2 * i + 2
        if (l >= size) {
          snap(7, `${a[i]} at index ${i} has no children in the heap (2·${i} + 1 = ${l} is past the end), so it stays.`, { current: [i] }, { i })
          return
        }
        let largest = i
        comparisons++
        if (a[l] > a[largest]) largest = l
        const children = [l]
        if (r < size) {
          children.push(r)
          comparisons++
          if (a[r] > a[largest]) largest = r
        }
        const pointers: Record<string, number> = { i, '2i+1': l }
        if (r < size) pointers['2i+2'] = r
        const kids = r < size ? `${a[l]} and ${a[r]}` : `${a[l]}, its only child`
        snap(
          8,
          largest === i
            ? `Compare ${a[i]} at index ${i} with its children ${kids}: ${a[i]} is already the largest.`
            : `Compare ${a[i]} at index ${i} with its children ${kids}: ${a[largest]} at index ${largest} is larger.`,
          { current: [i], compare: children },
          pointers,
        )
        if (largest === i) {
          snap(9, `${a[i]} is at least as large as its children, so this part of the heap is in order.`, { current: [i] }, { i })
          return
        }
        swap(i, largest)
        snap(
          10,
          `Swap them: ${a[largest]} moves down to index ${largest} and ${a[i]} moves up to index ${i}.`,
          { swap: [i, largest] },
          { i, largest },
        )
        i = largest
      }
    }

    const lastParent = Math.floor(n / 2) - 1
    snap(
      null,
      `Start with ${n} unsorted values. The children of index i are at 2i + 1 and 2i + 2, so the array is read as a binary tree.`,
    )
    snap(0, `Build phase: make the array a max-heap, sifting down each parent from the last one, index ${lastParent}, back to the root.`, undefined, { i: lastParent })

    for (let i = lastParent; i >= 0; i--) {
      snap(
        1,
        i === 0
          ? `Sift down ${a[0]}, the root. Every parent below it is already in order.`
          : `Sift down ${a[i]} at index ${i}, so its part of the tree becomes a heap.`,
        { current: [i] },
        { i },
      )
      siftDown(i, n)
    }

    snap(
      2,
      `The heap is built: every parent is at least as large as its children, so the largest value, ${a[0]}, is at the root. Extract phase next.`,
      undefined,
      { root: 0, end: n - 1 },
    )

    for (let end = n - 1; end >= 1; end--) {
      const top = a[0]
      swap(0, end)
      heap = end
      // Once the heap is down to one value, that value is final too.
      sortedFrom = end === 1 ? 0 : end
      snap(
        3,
        end === 1
          ? `Swap ${top}, the root, with ${a[0]} at index 1. ${top} is in place, and so is ${a[0]}, the last value left.`
          : `Swap ${top}, the largest value left, with ${a[0]} at index ${end}. ${top} is in its final place and the heap shrinks to ${end}.`,
        { swap: [0, end] },
        { root: 0, end },
      )
      if (end > 1) {
        snap(4, `Sift ${a[0]} down from the root to repair the heap of ${end} values.`, { current: [0] }, { i: 0 })
        siftDown(0, end)
      }
    }

    heap = 0
    sortedFrom = 0
    snap(5, `Sorted with ${comparisons} comparisons and ${swaps} swaps.`)
    return a
  },
}
