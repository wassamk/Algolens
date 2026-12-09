import type { AlgorithmModule } from '../../types.ts'
import type { BarsState } from '../../views.ts'

/*
 * Insertion sort. The key is shown sliding left one place per shift: each
 * "A[j + 1] ← A[j]" moves the larger value right and the key into the gap it left, so
 * the view animates it as an adjacent swap. The sorted part is a growing prefix, marked
 * `range`; `sortedFrom` stays at n until the end, because it means a final suffix.
 * Pseudocode line numbers below match the `line` of each emitted step.
 */

const PSEUDOCODE = [
  'for i ← 1 to n − 1', //                         0
  '  key ← A[i]', //                               1
  '  j ← i − 1', //                                2
  '  while j ≥ 0 and A[j] > key', //               3
  '    A[j + 1] ← A[j]', //                        4
  '    j ← j − 1', //                              5
  '  A[j + 1] ← key', //                           6
  'return A', //                                   7
]

const MIN = 2
const MAX = 16
const VALUE_MAX = 99

export const insertionSort: AlgorithmModule<number[], BarsState, number[]> = {
  view: 'bars',
  meta: {
    slug: 'insertion-sort',
    name: 'Insertion sort',
    course: 'dsa',
    guestAccess: true,
    courseName: 'Data Structures & Algorithms',
    topic: 'Sorting',
    difficulty: 'BEGINNER',
    summary:
      'Builds a sorted part at the front of the list one value at a time, sliding each new value left until it sits in the right place.',
    description: [
      'Insertion sort works the way many people sort a hand of playing cards. The left part of the list is kept in order. Each round takes the next value, called the key, and moves it left past every larger value until it reaches a smaller or equal one, then drops it into that gap.',
      'The sorted part grows by one value every round, so after n − 1 rounds the whole list is in order. A value only moves as far as it needs to: on a list that is already sorted, every key stops after a single comparison, which gives the O(n) best case. On a reversed list every key travels all the way to the front, which gives the O(n²) worst case.',
      'Because it is simple, works in place and is fast on small or nearly sorted lists, insertion sort is used inside faster algorithms. Many library sorts switch to it for short runs, for example inside Timsort and introsort.',
    ],
    howItWorks: [
      {
        title: 'Start with one value',
        body: 'A list of one value is already sorted, so the first value forms the sorted part on its own.',
      },
      {
        title: 'Pick the key',
        body: 'Take the first value after the sorted part. This is the key to insert.',
      },
      {
        title: 'Shift larger values right',
        body: 'Compare the key with the value on its left. While that value is larger, move it one place right, so the key moves one place left.',
      },
      {
        title: 'Drop the key in',
        body: 'Stop at a value that is smaller or equal, or at the start of the list. The key belongs right there, and the sorted part is now one value longer.',
      },
      {
        title: 'Repeat to the end',
        body: 'Pick the next key and insert it the same way, until no unsorted values are left.',
      },
    ],
    complexity: { best: 'O(n)', average: 'O(n²)', worst: 'O(n²)', space: 'O(1)' },
    properties: [
      { label: 'Stable', value: 'Yes', hint: 'Equal values keep their original order, because the key stops at the first value that is not larger.' },
      { label: 'In place', value: 'Yes', hint: 'It only moves values inside the list and keeps the key in one variable.' },
      { label: 'Adaptive', value: 'Yes', hint: 'On a nearly sorted list each key moves only a few places, so it runs close to O(n).' },
      { label: 'Method', value: 'Insertion', hint: 'It sorts by inserting each value into the sorted part on its left.' },
    ],
    pseudocode: PSEUDOCODE,
    legend: [
      { mark: 'current', label: 'Key being inserted' },
      { mark: 'compare', label: 'Compared with' },
      { mark: 'swap', label: 'Shifting' },
      { mark: 'range', label: 'Sorted part' },
      { mark: 'sorted', label: 'In final place' },
    ],
    metrics: [
      { key: 'pass', label: 'Pass' },
      { key: 'comparisons', label: 'Comparisons' },
      { key: 'shifts', label: 'Shifts' },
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
    let shifts = 0
    let pass = 0
    let sortedFrom = n
    // `marks` name the bars that play a part in this step; every other bar in 0..prefixEnd
    // is marked `range` (the sorted part). Specific marks come first, so they win.
    const snap = (line: number | null, note: string, prefixEnd: number, marks: Record<string, number[]> = {}) => {
      const taken = new Set(Object.values(marks).flat())
      const range: number[] = []
      for (let k = 0; k <= prefixEnd; k++) if (!taken.has(k)) range.push(k)
      const all = range.length > 0 ? { ...marks, range } : marks
      emit({
        state: { values: [...a], ids: [...ids], sortedFrom },
        line,
        note,
        marks: Object.keys(all).length > 0 ? all : undefined,
        metrics: { pass, comparisons, shifts },
      })
    }

    snap(null, `Start with ${n} values. The first value, ${a[0]}, is a sorted part of length one.`, 0)

    for (let i = 1; i < n; i++) {
      pass = i
      const key = a[i]
      snap(1, `Pass ${pass}: take ${key} as the key and insert it into the sorted part on its left.`, i - 1, { current: [i] })

      // k is where the key sits now; j = k − 1 is the value it is compared with.
      let k = i
      while (k > 0) {
        const j = k - 1
        comparisons++
        const larger = a[j] > key
        snap(
          3,
          larger
            ? `Compare ${a[j]} with the key ${key}: ${a[j]} is larger, so it shifts one place right.`
            : `Compare ${a[j]} with the key ${key}: ${a[j]} is not larger, so the key stops here.`,
          i,
          { current: [k], compare: [j] },
        )
        if (!larger) break
        ;[a[j], a[k]] = [a[k], a[j]]
        ;[ids[j], ids[k]] = [ids[k], ids[j]]
        shifts++
        snap(4, `Shift ${a[k]} right into position ${k}; the key ${key} moves left to position ${j}.`, i, { swap: [j, k] })
        k = j
      }

      snap(
        6,
        k === 0
          ? `No value left to compare: place ${key} at the front. The first ${i + 1} values are now sorted.`
          : `Place ${key} at position ${k}. The first ${i + 1} values are now sorted.`,
        i,
        { current: [k] },
      )
    }

    sortedFrom = 0
    snap(7, `Sorted in ${pass} ${pass === 1 ? 'pass' : 'passes'}, ${comparisons} comparisons and ${shifts} shifts.`, -1)
    return a
  },
}
