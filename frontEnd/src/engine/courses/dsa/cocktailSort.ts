import type { AlgorithmModule } from '../../types.ts'
import type { BarsState } from '../../views.ts'

/*
 * Cocktail shaker sort: bubble sort that alternates direction. A forward pass carries the
 * largest unsorted value to the right end, a backward pass carries the smallest to the
 * left end, and it stops after a pass with no swaps.
 * Pseudocode line numbers below match the `line` of each emitted step.
 */

const PSEUDOCODE = [
  'start ← 0, end ← n − 1', //                    0
  'repeat', //                                     1
  '  for j ← start to end − 1  (forward)', //     2
  '    if A[j] > A[j + 1]: swap them', //         3
  '  end ← end − 1', //                            4
  '  for j ← end − 1 down to start  (backward)', // 5
  '    if A[j] > A[j + 1]: swap them', //         6
  '  start ← start + 1', //                        7
  'until a pass makes no swaps', //               8
]

const MIN = 2
const MAX = 16
const VALUE_MAX = 99

const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, k) => from + k)

export const cocktailSort: AlgorithmModule<number[], BarsState, number[]> = {
  view: 'bars',
  meta: {
    slug: 'cocktail-sort',
    name: 'Cocktail sort',
    course: 'dsa',
    guestAccess: false,
    courseName: 'Data Structures & Algorithms',
    topic: 'Sorting',
    difficulty: 'BEGINNER',
    summary:
      'Bubble sort that sweeps in both directions: forward to push the largest value right, then backward to pull the smallest value left.',
    description: [
      'Cocktail sort, also called cocktail shaker sort or bidirectional bubble sort, compares and swaps neighbouring values just like bubble sort. The difference is the direction: after a pass from left to right, it makes a pass from right to left, like a shaker moving back and forth.',
      'The forward pass carries the largest unsorted value to the right end. The backward pass carries the smallest unsorted value to the left end. So the sorted part grows from both sides, and the unsorted middle shrinks by two values per round.',
      'This fixes bubble sort\'s weak spot with "turtles": small values near the end of the list. Bubble sort moves them left by only one place per pass, but a single backward pass of cocktail sort carries them all the way. It still needs O(n²) comparisons in the worst case, so it is a teaching algorithm rather than one used on large data.',
    ],
    howItWorks: [
      { title: 'Sweep forward', body: 'Compare neighbours from left to right and swap any pair that is out of order. The largest value ends up at the right end.' },
      { title: 'Shrink from the right', body: 'That last position is now final, so the next sweeps stop one place earlier.' },
      { title: 'Sweep backward', body: 'Compare neighbours from right to left, again swapping pairs that are out of order. The smallest value ends up at the left end.' },
      { title: 'Shrink from the left', body: 'That first position is now final too. The unsorted part sits between the two sorted ends.' },
      { title: 'Repeat or stop', body: 'Keep alternating. When a sweep makes no swaps, everything is in order and the sort stops early.' },
    ],
    complexity: { best: 'O(n)', average: 'O(n²)', worst: 'O(n²)', space: 'O(1)' },
    properties: [
      { label: 'Stable', value: 'Yes', hint: 'Only a strictly larger value moves right, so equal values keep their order.' },
      { label: 'In place', value: 'Yes', hint: 'It only swaps values inside the list.' },
      { label: 'Adaptive', value: 'Yes', hint: 'On a sorted list the first sweep makes no swaps and it stops.' },
      { label: 'Method', value: 'Exchanging', hint: 'Like bubble sort, it sorts by exchanging neighbouring values, in both directions.' },
    ],
    pseudocode: PSEUDOCODE,
    legend: [
      { mark: 'current', label: 'Current element' },
      { mark: 'compare', label: 'Compared with' },
      { mark: 'swap', label: 'Swapping' },
      { mark: 'sorted', label: 'In final place' },
    ],
    metrics: [
      { key: 'pass', label: 'Sweep' },
      { key: 'comparisons', label: 'Comparisons' },
      { key: 'swaps', label: 'Swaps' },
    ],
  },

  presets: [
    { id: 'random', label: 'Random', input: [34, 12, 52, 8, 41, 27, 60, 19] },
    { id: 'turtle', label: 'Small value at the end', input: [12, 18, 25, 31, 40, 47, 55, 6] },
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
    const ids = a.map((_, k) => k)
    let comparisons = 0
    let swaps = 0
    let pass = 0
    let start = 0
    let end = n - 1
    // Positions start..end are unsorted; everything outside is final. The view only knows a
    // sorted right end (sortedFrom), so the sorted left end is drawn as a mark.
    const snap = (line: number | null, note: string, marks: Record<string, number[]> = {}) =>
      emit({
        state: { values: [...a], ids: [...ids], sortedFrom: end + 1 },
        line,
        note,
        marks: { ...marks, sorted: range(0, start - 1) },
        metrics: { pass, comparisons, swaps },
      })
    const compareAt = (j: number, line: number, forward: boolean) => {
      comparisons++
      const larger = a[j] > a[j + 1]
      const [cur, other] = forward ? [j, j + 1] : [j + 1, j]
      snap(
        line,
        larger
          ? `Compare ${a[j]} and ${a[j + 1]}: out of order, so they must swap.`
          : `Compare ${a[j]} and ${a[j + 1]}: already in order, nothing to do.`,
        { current: [cur], compare: [other] },
      )
      if (!larger) return false
      ;[a[j], a[j + 1]] = [a[j + 1], a[j]]
      ;[ids[j], ids[j + 1]] = [ids[j + 1], ids[j]]
      swaps++
      snap(line, forward ? `Swap them. ${a[j + 1]} moves one place to the right.` : `Swap them. ${a[j]} moves one place to the left.`, {
        swap: [j, j + 1],
      })
      return true
    }

    snap(null, `Start with ${n} unsorted values. Sweeps alternate: forward pushes the largest right, backward pulls the smallest left.`)
    snap(0, `The unsorted part is positions ${start + 1} to ${end + 1}, the whole list.`)

    while (start < end) {
      pass++
      let swapped = false
      snap(2, `Sweep ${pass}, forward: compare neighbours from position ${start + 1} to ${end + 1}.`)
      for (let j = start; j < end; j++) swapped = compareAt(j, 3, true) || swapped
      if (!swapped) {
        start = end + 1
        snap(8, `Sweep ${pass} made no swaps, so every pair is in order. Stop early.`)
        break
      }
      end--
      snap(4, `Sweep ${pass} done: ${a[end + 1]} is in its final place at the right end.`)
      if (start >= end) break

      pass++
      swapped = false
      snap(5, `Sweep ${pass}, backward: compare neighbours from position ${end + 1} back to ${start + 1}.`)
      for (let j = end - 1; j >= start; j--) swapped = compareAt(j, 6, false) || swapped
      start++
      if (!swapped) {
        start = end + 1
        snap(8, `Sweep ${pass} made no swaps, so every pair is in order. Stop early.`)
        break
      }
      snap(7, `Sweep ${pass} done: ${a[start - 1]} is in its final place at the left end.`)
    }

    start = 0
    end = -1
    snap(8, `Sorted in ${pass} ${pass === 1 ? 'sweep' : 'sweeps'}, ${comparisons} comparisons and ${swaps} swaps.`)
    return a
  },
}
