import type { AlgorithmModule } from '../../types.ts'
import type { BarsState } from '../../views.ts'

/*
 * Bubble sort with the early exit: a pass with no swaps means the array is sorted,
 * which gives the O(n) best case on sorted input.
 * Pseudocode line numbers below match the `line` of each emitted step.
 */

const PSEUDOCODE = [
  'for i ← 0 to n − 2', //                    0
  '  swapped ← false', //                     1
  '  for j ← 0 to n − i − 2', //              2
  '    if A[j] > A[j + 1]', //                3
  '      swap A[j] and A[j + 1]', //          4
  '      swapped ← true', //                  5
  '  if not swapped: stop early', //          6
  'return A', //                              7
]

const MIN = 2
const MAX = 16
const VALUE_MAX = 99

export const bubbleSort: AlgorithmModule<number[], BarsState, number[]> = {
  view: 'bars',
  meta: {
    slug: 'bubble-sort',
    name: 'Bubble sort',
    course: 'dsa',
    guestAccess: true,
    courseName: 'Data Structures & Algorithms',
    topic: 'Sorting',
    difficulty: 'BEGINNER',
    summary:
      'Walks through the list again and again, swapping neighbours that are out of order, until a full pass makes no swaps.',
    description: [
      'Bubble sort is one of the simplest sorting algorithms. It only ever looks at two neighbouring values at a time: if the left one is larger, the two trade places. Repeat that across the whole list and the largest value is carried to the end, like a bubble rising to the surface.',
      'Each pass fixes one more value at the right end, so the unsorted part shrinks by one every time. When a pass finishes without a single swap, every pair is already in order and the algorithm can stop early.',
      'It is rarely used on real data because it does far more comparisons than merge sort or quicksort on large inputs. It is still worth learning: the idea of comparing and swapping neighbours appears in many other algorithms, and its behaviour is easy to follow step by step.',
    ],
    howItWorks: [
      {
        title: 'Start at the left',
        body: 'Look at the first two values in the list.',
      },
      {
        title: 'Compare the pair',
        body: 'If the left value is larger than the right one, swap them. Otherwise leave them where they are.',
      },
      {
        title: 'Move one place right',
        body: 'Shift the pair one position to the right and compare again, until you reach the end of the unsorted part.',
      },
      {
        title: 'Lock in the largest',
        body: 'After a full pass the largest unsorted value has reached its final place at the end. That position never needs to be checked again.',
      },
      {
        title: 'Repeat or stop',
        body: 'Start another pass over the remaining values. If a pass made no swaps, the list is sorted and you can stop.',
      },
    ],
    complexity: { best: 'O(n)', average: 'O(n²)', worst: 'O(n²)', space: 'O(1)' },
    properties: [
      { label: 'Stable', value: 'Yes', hint: 'Equal values keep their original order, because only a strictly larger value moves right.' },
      { label: 'In place', value: 'Yes', hint: 'It only swaps values inside the list, so it needs no extra array.' },
      { label: 'Adaptive', value: 'Yes', hint: 'On a list that is already sorted it stops after one pass.' },
      { label: 'Method', value: 'Exchanging', hint: 'It sorts by repeatedly exchanging neighbouring values.' },
    ],
    pseudocode: PSEUDOCODE,
    legend: [
      { mark: 'current', label: 'Current element' },
      { mark: 'compare', label: 'Compared with' },
      { mark: 'swap', label: 'Swapping' },
      { mark: 'sorted', label: 'In final place' },
    ],
    metrics: [
      { key: 'pass', label: 'Pass' },
      { key: 'comparisons', label: 'Comparisons' },
      { key: 'swaps', label: 'Swaps' },
    ],
  },

  presets: [
    { id: 'random', label: 'Random', input: [34, 12, 52, 8, 41, 27, 60, 19] },
    { id: 'nearly-sorted', label: 'Nearly sorted', input: [5, 12, 18, 16, 27, 33, 41, 58] },
    { id: 'reversed', label: 'Reversed (worst case)', input: [64, 55, 47, 38, 29, 21, 13, 6] },
    { id: 'sorted', label: 'Already sorted (best case)', input: [7, 14, 22, 30, 39, 46, 53, 61] },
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
    let pass = 0
    let sortedFrom = n
    const snap = (line: number | null, note: string, marks?: Record<string, number[]>) =>
      emit({ state: { values: [...a], ids: [...ids], sortedFrom }, line, note, marks, metrics: { pass, comparisons, swaps } })

    snap(null, `Start with ${n} unsorted values. Each pass moves the largest remaining value to the end.`)

    for (let i = 0; i < n - 1; i++) {
      pass = i + 1
      let swapped = false
      snap(1, `Pass ${pass}: scan positions 1 to ${n - i} and swap any pair that is out of order.`)

      for (let j = 0; j < n - i - 1; j++) {
        comparisons++
        const larger = a[j] > a[j + 1]
        snap(
          3,
          larger
            ? `Compare ${a[j]} and ${a[j + 1]}: ${a[j]} is larger, so they must swap.`
            : `Compare ${a[j]} and ${a[j + 1]}: already in order, nothing to do.`,
          { current: [j], compare: [j + 1] },
        )
        if (larger) {
          ;[a[j], a[j + 1]] = [a[j + 1], a[j]]
          ;[ids[j], ids[j + 1]] = [ids[j + 1], ids[j]]
          swaps++
          swapped = true
          snap(4, `Swap them. ${a[j + 1]} moves one place to the right.`, { swap: [j, j + 1] })
        }
      }

      if (!swapped) {
        sortedFrom = 0
        snap(6, `Pass ${pass} made no swaps, so every pair is in order. Stop early.`)
        break
      }
      // After the pass that fixes position 1, the value at position 0 is final too.
      const lastPair = n - i - 1 === 1
      sortedFrom = lastPair ? 0 : n - i - 1
      snap(
        0,
        lastPair
          ? `Pass ${pass} done: ${a[n - i - 1]} is in its final place, and so is ${a[0]}, the last value left.`
          : `Pass ${pass} done: ${a[n - i - 1]} has bubbled up to its final place.`,
      )
    }

    sortedFrom = 0
    snap(7, `Sorted in ${pass} ${pass === 1 ? 'pass' : 'passes'}, ${comparisons} comparisons and ${swaps} swaps.`)
    return a
  },
}
