import type { AlgorithmModule } from '../../types.ts'
import type { BarsState } from '../../views.ts'

/*
 * Quick sort with the Lomuto partition: the pivot is the last value of the range, and
 * i marks where the next value that is not larger than the pivot goes. Starting i at lo
 * (rather than lo − 1) keeps both indexes inside the range, so the view can draw them.
 * Pseudocode line numbers below match the `line` of each emitted step.
 */

const PSEUDOCODE = [
  'quickSort(A, lo, hi)', //                  0
  '  if lo ≥ hi: return', //                  1
  '  pivot ← A[hi]', //                       2
  '  i ← lo', //                              3
  '  for j ← lo to hi − 1', //                4
  '    if A[j] ≤ pivot', //                   5
  '      swap A[i] and A[j]', //              6
  '      i ← i + 1', //                       7
  '  swap A[i] and A[hi]', //                 8
  '  quickSort(A, lo, i − 1)', //             9
  '  quickSort(A, i + 1, hi)', //             10
]

const MIN = 2
const MAX = 16
const VALUE_MAX = 99

const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, k) => from + k)

export const quickSort: AlgorithmModule<number[], BarsState, number[]> = {
  view: 'bars',
  meta: {
    slug: 'quick-sort',
    name: 'Quick sort',
    course: 'dsa',
    guestAccess: false,
    courseName: 'Data Structures & Algorithms',
    topic: 'Sorting',
    difficulty: 'INTERMEDIATE',
    summary:
      'Picks a pivot, moves every value that is not larger to its left and the rest to its right, then sorts both sides the same way.',
    description: [
      'Quick sort is a divide-and-conquer algorithm. It picks one value of the list, the pivot, and rearranges the list so that every value not larger than the pivot comes before it and every larger value comes after it. That step is called partitioning, and when it ends the pivot is in its final sorted place. The two sides are then sorted separately, in exactly the same way, until every part has one value or none.',
      'This version uses the Lomuto partition, which takes the last value of the range as the pivot. A marker i starts at the left end of the range. A second marker j walks through the range, and whenever it finds a value that is not larger than the pivot, that value is swapped to position i and i moves one place right. At the end, the pivot is swapped into position i, between the two groups.',
      'On average the pivot splits the range into two parts of similar size, which gives O(n log n) time, and quick sort is one of the fastest sorts in practice. A last-value pivot has a weak spot, though: on a list that is already sorted, the pivot is always the largest value in its range, so one side gets everything and the other side nothing. Each partition then removes only one value, and the comparisons add up to n(n − 1) / 2, the O(n²) worst case. Real implementations avoid this by picking the pivot at random or as the median of three values.',
    ],
    howItWorks: [
      {
        title: 'Pick a pivot',
        body: 'Take the last value of the range as the pivot.',
      },
      {
        title: 'Scan the range',
        body: 'Move j from the left end to just before the pivot. Each value not larger than the pivot is swapped to position i, and i moves one place right.',
      },
      {
        title: 'Place the pivot',
        body: 'Swap the pivot into position i. Everything on its left is not larger and everything on its right is larger, so the pivot is in its final place.',
      },
      {
        title: 'Sort both sides',
        body: 'Quick sort the values left of the pivot, then the values right of it, in the same way.',
      },
      {
        title: 'Stop at tiny ranges',
        body: 'A range with one value or none is already sorted. When every range is that small, the whole list is sorted.',
      },
    ],
    complexity: { best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n²)', space: 'O(log n)' },
    properties: [
      { label: 'Stable', value: 'No', hint: 'Long-distance swaps can carry a value past an equal one, so equal values may change order.' },
      { label: 'In place', value: 'Yes', hint: 'It swaps values inside the list; only the recursion uses extra memory, about log n calls deep on average.' },
      { label: 'Adaptive', value: 'No', hint: 'Sorted input does not help; with a last-value pivot it is the worst case.' },
      { label: 'Method', value: 'Partitioning', hint: 'Divide and conquer: each partition places one pivot and splits the rest into two smaller problems.' },
    ],
    pseudocode: PSEUDOCODE,
    legend: [
      { mark: 'blink', label: 'Pivot' },
      { mark: 'current', label: 'Scanned by j' },
      { mark: 'compare', label: 'Not larger than pivot (left of i)' },
      { mark: 'swap', label: 'Swapping' },
      { mark: 'range', label: 'Range being partitioned' },
      { mark: 'discarded', label: 'Outside the range' },
      { mark: 'sorted', label: 'In final place' },
    ],
    metrics: [
      { key: 'partitions', label: 'Partitions' },
      { key: 'depth', label: 'Depth' },
      { key: 'comparisons', label: 'Comparisons' },
      { key: 'swaps', label: 'Swaps' },
    ],
  },

  presets: [
    { id: 'random', label: 'Random', input: [34, 12, 52, 8, 41, 27, 60, 19] },
    { id: 'nearly-sorted', label: 'Nearly sorted', input: [5, 12, 18, 16, 27, 33, 41, 58] },
    { id: 'reversed', label: 'Reversed', input: [64, 55, 47, 38, 29, 21, 13, 6] },
    { id: 'sorted', label: 'Already sorted (worst case)', input: [7, 14, 22, 30, 39, 46, 53, 61] },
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
    // Positions whose value is final: every placed pivot, and every range of one value.
    const final = new Set<number>()
    let comparisons = 0
    let swaps = 0
    let partitions = 0
    let depth = 0
    let sortedFrom = n

    /*
     * Marks for one frame. The range lo..hi is lit up, final positions are `sorted` and
     * everything else outside the range is dimmed. `special` names the roles inside the
     * range (pivot, j, the small side, a swap); the first mark listed wins a position.
     */
    const marksFor = (lo: number, hi: number, special: Record<string, number[]> = {}) => {
      const taken = new Set(Object.values(special).flat())
      const all: Record<string, number[]> = {
        ...special,
        range: range(lo, hi).filter((k) => !taken.has(k) && !final.has(k)),
        sorted: range(0, n - 1).filter((k) => final.has(k) && !taken.has(k)),
        discarded: range(0, n - 1).filter((k) => (k < lo || k > hi) && !final.has(k)),
      }
      return Object.fromEntries(Object.entries(all).filter(([, positions]) => positions.length > 0))
    }
    const snap = (line: number | null, note: string, marks?: Record<string, number[]>, pointers?: Record<string, number>) =>
      emit({
        state: { values: [...a], ids: [...ids], sortedFrom, ...(pointers ? { pointers } : {}) },
        line,
        note,
        marks,
        metrics: { partitions, depth, comparisons, swaps },
      })
    const swap = (x: number, y: number) => {
      ;[a[x], a[y]] = [a[y], a[x]]
      ;[ids[x], ids[y]] = [ids[y], ids[x]]
      swaps++
    }

    const sort = (lo: number, hi: number) => {
      if (lo > hi) return
      depth++
      if (lo === hi) {
        final.add(lo)
        snap(1, `Position ${lo} holds a single value, ${a[lo]}, so it is already in its final place.`, marksFor(lo, hi))
        depth--
        return
      }

      snap(0, `Quick sort positions ${lo} to ${hi} (${hi - lo + 1} values).`, marksFor(lo, hi))
      partitions++
      const pivot = a[hi]
      snap(2, `The pivot is ${pivot}, the last value of the range.`, marksFor(lo, hi, { blink: [hi] }), { pivot: hi })
      let i = lo
      snap(3, `i starts at position ${lo}: values not larger than ${pivot} will be gathered to its left.`, marksFor(lo, hi, { blink: [hi] }), {
        i,
        pivot: hi,
      })

      for (let j = lo; j < hi; j++) {
        comparisons++
        const small = a[j] <= pivot
        snap(
          5,
          small
            ? `Compare ${a[j]} with the pivot ${pivot}: it is not larger, so it belongs on the left.`
            : `Compare ${a[j]} with the pivot ${pivot}: it is larger, so it stays on the right of i.`,
          marksFor(lo, hi, { current: [j], blink: [hi], compare: range(lo, i - 1) }),
          { i, j, pivot: hi },
        )
        if (!small) continue
        if (i !== j) {
          swap(i, j)
          snap(6, `Swap ${a[i]} into position ${i}, and ${a[j]} moves to position ${j}.`, marksFor(lo, hi, { swap: [i, j], blink: [hi], compare: range(lo, i - 1) }), {
            i,
            j,
            pivot: hi,
          })
          i++
          snap(7, `Move i one place right, to position ${i}.`, marksFor(lo, hi, { blink: [hi], compare: range(lo, i - 1) }), { i, j, pivot: hi })
        } else {
          i++
          snap(7, `${a[j]} is already at position i, so no swap is needed; i moves one place right, to position ${i}.`, marksFor(lo, hi, { blink: [hi], compare: range(lo, i - 1) }), {
            i,
            j,
            pivot: hi,
          })
        }
      }

      if (i !== hi) {
        swap(i, hi)
        snap(8, `Swap the pivot ${pivot} with ${a[hi]} at position i, so the pivot sits between the two groups.`, marksFor(lo, hi, { swap: [i, hi], compare: range(lo, i - 1) }), {
          i,
          pivot: i,
        })
      }
      final.add(i)
      snap(
        8,
        i === hi
          ? `No value is larger than ${pivot}, so the pivot is already in place: position ${i} is final.`
          : `The pivot ${pivot} is in its final place at position ${i}: smaller or equal values on its left, larger on its right.`,
        marksFor(lo, hi),
        { pivot: i },
      )

      if (i - 1 >= lo) {
        snap(9, `Now sort the left part, positions ${lo} to ${i - 1}.`, marksFor(lo, i - 1))
        sort(lo, i - 1)
      }
      if (i + 1 <= hi) {
        snap(10, `Now sort the right part, positions ${i + 1} to ${hi}.`, marksFor(i + 1, hi))
        sort(i + 1, hi)
      }
      depth--
    }

    snap(null, `Start with ${n} unsorted values. Each partition puts one pivot in its final place.`)
    sort(0, n - 1)
    sortedFrom = 0
    snap(null, `Sorted after ${partitions} ${partitions === 1 ? 'partition' : 'partitions'}, ${comparisons} comparisons and ${swaps} swaps.`)
    return a
  },
}
