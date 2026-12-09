import type { AlgorithmModule } from '../../types.ts'
import type { BarsState } from '../../views.ts'

/*
 * Selection sort: each pass scans the unsorted part for its smallest value and swaps it
 * into the first unsorted position, so the sorted part grows from the left.
 * BarsState.sortedFrom marks a finished suffix, which doesn't fit a finished prefix, so
 * it stays at n until the end and every step marks positions 0..i−1 `sorted` instead.
 * Pseudocode line numbers below match the `line` of each emitted step.
 */

const PSEUDOCODE = [
  'for i ← 0 to n − 2', //                    0
  '  min ← i', //                             1
  '  for j ← i + 1 to n − 1', //              2
  '    if A[j] < A[min]', //                  3
  '      min ← j', //                         4
  '  if min ≠ i', //                          5
  '    swap A[i] and A[min]', //              6
  'return A', //                              7
]

const MIN = 2
const MAX = 16
const VALUE_MAX = 99

export const selectionSort: AlgorithmModule<number[], BarsState, number[]> = {
  view: 'bars',
  meta: {
    slug: 'selection-sort',
    name: 'Selection sort',
    course: 'dsa',
    guestAccess: true,
    courseName: 'Data Structures & Algorithms',
    topic: 'Sorting',
    difficulty: 'BEGINNER',
    summary:
      'Finds the smallest value in the unsorted part, swaps it to the front of that part, and repeats until nothing is left.',
    description: [
      'Selection sort splits the list into a sorted part on the left and an unsorted part on the right. At first the sorted part is empty. Each pass scans the whole unsorted part, remembers where its smallest value is, and swaps that value into the first unsorted position. The sorted part then grows by one.',
      'The number of comparisons never changes: every pass looks at every remaining value, whatever order they are in, so a list that is already sorted takes as long as a reversed one. In exchange it makes very few swaps, at most one per pass, which helps when writing a value is much more expensive than reading it.',
      'Because the swap can jump a value over many others, two equal values may end up in the opposite order, so selection sort is not stable. Like bubble sort it is too slow for large inputs, but it is a clear first example of building a sorted list one position at a time.',
    ],
    howItWorks: [
      {
        title: 'Start at the first position',
        body: 'Everything from this position to the end is still unsorted. Assume the value here is the smallest.',
      },
      {
        title: 'Scan for the smallest',
        body: 'Compare each remaining value with the smallest found so far. Whenever one is smaller, remember its position instead.',
      },
      {
        title: 'Swap it into place',
        body: 'When the scan reaches the end, swap the smallest value with the value at the first unsorted position. If it is already there, nothing moves.',
      },
      {
        title: 'Grow the sorted part',
        body: 'That position now holds its final value and is never looked at again. Move one position to the right.',
      },
      {
        title: 'Repeat until one is left',
        body: 'Keep going until only the last position remains. It must hold the largest value, so the list is sorted.',
      },
    ],
    complexity: { best: 'O(n²)', average: 'O(n²)', worst: 'O(n²)', space: 'O(1)' },
    properties: [
      { label: 'Stable', value: 'No', hint: 'The swap can carry a value past an equal one, which reverses their original order.' },
      { label: 'In place', value: 'Yes', hint: 'It only swaps values inside the list, so it needs no extra array.' },
      { label: 'Adaptive', value: 'No', hint: 'It scans the whole unsorted part on every pass, even when the list is already sorted.' },
      { label: 'Method', value: 'Selection', hint: 'It sorts by repeatedly selecting the smallest remaining value.' },
    ],
    pseudocode: PSEUDOCODE,
    legend: [
      { mark: 'current', label: 'Position being filled' },
      { mark: 'compare', label: 'Compared with' },
      { mark: 'visited', label: 'Smallest so far' },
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
    let pass = 0
    let sortedFrom = n
    // Positions 0..done−1 hold their final values.
    let done = 0
    // The view colours a bar by the first mark that lists it, so the step's own marks go
    // before `sorted`. Pointers are always set (empty when unused) so the labels keep their space.
    const snap = (
      line: number | null,
      note: string,
      marks: Record<string, number[]> = {},
      pointers: Record<string, number> = {},
    ) => {
      const all = done > 0 ? { ...marks, sorted: Array.from({ length: done }, (_, k) => k) } : marks
      emit({
        state: { values: [...a], ids: [...ids], sortedFrom, pointers },
        line,
        note,
        marks: Object.keys(all).length > 0 ? all : undefined,
        metrics: { pass, comparisons, swaps },
      })
    }

    snap(null, `Start with ${n} unsorted values. Each pass moves the smallest remaining value to the front.`)

    for (let i = 0; i < n - 1; i++) {
      pass = i + 1
      let min = i
      snap(
        1,
        `Pass ${pass}: fill position ${i}. Start by taking ${a[i]} as the smallest value so far.`,
        { visited: [min], current: [i] },
        { i, min },
      )

      for (let j = i + 1; j < n; j++) {
        comparisons++
        const smaller = a[j] < a[min]
        snap(
          3,
          smaller
            ? `Compare ${a[j]} with the smallest so far, ${a[min]}: ${a[j]} is smaller.`
            : `Compare ${a[j]} with the smallest so far, ${a[min]}: not smaller, keep ${a[min]}.`,
          { compare: [j], visited: [min], current: [i] },
          { i, j, min },
        )
        if (smaller) {
          min = j
          snap(4, `Remember position ${j}: ${a[j]} is the new smallest value.`, { visited: [min], current: [i] }, { i, j, min })
        }
      }

      if (min !== i) {
        snap(5, `The smallest value, ${a[min]}, is at position ${min}, not ${i}, so it must move.`, { visited: [min], current: [i] }, { i, min })
        ;[a[i], a[min]] = [a[min], a[i]]
        ;[ids[i], ids[min]] = [ids[min], ids[i]]
        swaps++
        snap(6, `Swap them. ${a[i]} moves to position ${i} and ${a[min]} takes its old place.`, { swap: [i, min] }, { i, min })
      } else {
        snap(5, `The smallest value, ${a[i]}, is already at position ${i}, so nothing moves.`, { visited: [i], current: [i] }, { i, min })
      }

      // After the last pass, the one value left at the end is final too.
      const lastPass = i === n - 2
      done = lastPass ? n : i + 1
      snap(
        0,
        lastPass
          ? `Pass ${pass} done: ${a[i]} is in its final place, and so is ${a[n - 1]}, the last value left.`
          : `Pass ${pass} done: ${a[i]} is in its final place at position ${i}.`,
      )
    }

    sortedFrom = 0
    done = n
    snap(7, `Sorted in ${pass} ${pass === 1 ? 'pass' : 'passes'}, ${comparisons} comparisons and ${swaps} swaps.`)
    return a
  },
}
