import type { AlgorithmModule } from '../../types.ts'
import type { BarsState } from '../../views.ts'

/*
 * Top-down (recursive) merge sort. Split the range in half, sort each half, then merge
 * the two sorted halves by repeatedly taking the smaller front value.
 *
 * The real merge copies values into a temporary array T and copies T back afterwards.
 * Drawing a second array would halve the bars, so the replay merges inside the array
 * instead: when the right half's front is taken, it slides left into the next output
 * place and the rest of the left half shifts one place right to make room. Every frame
 * then shows exactly what A[lo..hi] holds once the real merge has copied T back, and
 * the comparisons and their order are the same.
 * Pseudocode line numbers below match the `line` of each emitted step.
 */

const PSEUDOCODE = [
  'mergeSort(A, lo, hi)', //                          0
  '  if lo ≥ hi: return', //                          1
  '  mid ← ⌊(lo + hi) / 2⌋', //                       2
  '  mergeSort(A, lo, mid)', //                       3
  '  mergeSort(A, mid + 1, hi)', //                   4
  '  merge(A, lo, mid, hi)', //                       5
  'merge(A, lo, mid, hi)', //                         6
  '  i ← lo, j ← mid + 1, T ← empty', //              7
  '  while i ≤ mid and j ≤ hi', //                    8
  '    if A[i] ≤ A[j]', //                            9
  '      append A[i] to T, i ← i + 1', //             10
  '    else append A[j] to T, j ← j + 1', //          11
  '  append the leftover half to T', // 12
  '  copy T back into A[lo..hi]', //                  13
]

const MIN = 2
const MAX = 16
const VALUE_MAX = 99

/** Indexes from..to, inclusive (empty when from > to). */
const span = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, k) => from + k)

export const mergeSort: AlgorithmModule<number[], BarsState, number[]> = {
  view: 'bars',
  meta: {
    slug: 'merge-sort',
    name: 'Merge sort',
    course: 'dsa',
    guestAccess: false,
    courseName: 'Data Structures & Algorithms',
    topic: 'Sorting',
    difficulty: 'INTERMEDIATE',
    summary:
      'Splits the list in half until every piece holds one value, then merges the pieces back together in order.',
    description: [
      'Merge sort is a divide and conquer algorithm. A list of one value is already sorted, so it keeps splitting the list in half, and each half in half again, until every piece is a single value. Then it works its way back up, merging pairs of sorted pieces into longer sorted pieces until the whole list is one sorted run.',
      'Merging is where the work happens. Two sorted halves are read from the front: compare the first value of each, take the smaller one, and move on in that half. When one half runs out, the rest of the other half follows as it is. On a tie the left value is taken first, which keeps equal values in their original order and makes merge sort stable.',
      'Splitting in half gives about log₂ n levels, and each level merges n values, so merge sort always does O(n log n) work, whatever the input looks like. The price is memory: a real merge writes into a temporary array and copies it back, which needs O(n) extra space. To keep everything in one picture, this replay shows each taken value sliding straight into its place, with the values in between shifting one step right; the result after each merge is the same as copying the temporary array back.',
    ],
    howItWorks: [
      {
        title: 'Split in half',
        body: 'Find the middle of the range and divide it into a left half and a right half.',
      },
      {
        title: 'Keep splitting',
        body: 'Sort each half the same way, by splitting it again. A piece with a single value is already sorted, so the splitting stops there.',
      },
      {
        title: 'Compare the fronts',
        body: 'To merge two sorted halves, look at the first value that has not been taken yet in each one.',
      },
      {
        title: 'Take the smaller',
        body: 'Put the smaller of the two front values next in the output and move on in its half. On a tie take the left one, so equal values keep their order.',
      },
      {
        title: 'Finish the merge',
        body: 'When one half runs out, the rest of the other half is already in order and follows as it is. Merge back up level by level until the whole list is one sorted run.',
      },
    ],
    complexity: { best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n log n)', space: 'O(n)' },
    properties: [
      { label: 'Stable', value: 'Yes', hint: 'On a tie the merge takes the value from the left half first, so equal values keep their original order.' },
      { label: 'In place', value: 'No', hint: 'Each merge writes into a temporary array, which takes up to n extra places.' },
      { label: 'Adaptive', value: 'No', hint: 'It splits and merges every level even when the list is already sorted, so it is never faster than O(n log n).' },
      { label: 'Method', value: 'Divide and conquer / Merging', hint: 'It splits the list into halves, sorts them separately and merges the sorted halves.' },
    ],
    pseudocode: PSEUDOCODE,
    legend: [
      { mark: 'current', label: 'Front of the left half' },
      { mark: 'compare', label: 'Front of the right half' },
      { mark: 'swap', label: 'Taken into place' },
      { mark: 'visited', label: 'Merged so far' },
      { mark: 'range', label: 'Range being sorted' },
      { mark: 'discarded', label: 'Outside the range' },
      { mark: 'sorted', label: 'In final place' },
    ],
    metrics: [
      { key: 'depth', label: 'Depth' },
      { key: 'comparisons', label: 'Comparisons' },
      { key: 'writes', label: 'Writes' },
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

  /*
   * Frames per call on a range lo..hi (everything outside it is dimmed):
   *   one value:  a single frame, it is already sorted                  (line 1)
   *   otherwise:  the middle is fenced off with `split`                 (line 2)
   *               each half is announced, then sorted recursively       (lines 3, 4)
   *               the merge starts with both fronts marked              (lines 5, 7)
   *               each comparison, then the value taken into place      (lines 9, 10 or 11)
   *               the rest of the unfinished half, and the merged run   (lines 12, 13)
   */
  run(input, emit) {
    const a = [...input]
    const n = a.length
    // ids[k] is the original position of the value now at k, so the view can follow each bar as it moves.
    const ids = a.map((_, k) => k)
    let comparisons = 0
    let writes = 0
    let depth = 0
    let sortedFrom = n
    const snap = (
      line: number | null,
      note: string,
      marks: Record<string, number[]> | undefined,
      extra: { pointers?: Record<string, number>; split?: number } = {},
    ) =>
      emit({
        state: { values: [...a], ids: [...ids], sortedFrom, pointers: {}, ...extra },
        line,
        note,
        // Drop empty groups, such as `discarded` while the whole array is in range.
        marks: marks && Object.fromEntries(Object.entries(marks).filter(([, at]) => at.length > 0)),
        metrics: { depth, comparisons, writes },
      })
    const outside = (lo: number, hi: number) => [...span(0, lo - 1), ...span(hi + 1, n - 1)]
    const list = (lo: number, hi: number) => a.slice(lo, hi + 1).join(', ')
    const plural = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`

    snap(null, `Start with ${plural(n, 'unsorted value', 'unsorted values')}. Merge sort splits them in half until each piece holds one value.`, undefined)

    const merge = (lo: number, mid: number, hi: number) => {
      // In-array merge: the output so far is lo..i−1, the left half i..mid, the right half j..hi.
      let i = lo
      let j = mid + 1
      // Marks for the merge: the merged prefix, the untouched rest of the range, and the dimmed outside.
      const around = (taken: number[]) => {
        const busy = new Set(taken)
        return {
          visited: span(lo, i - 1).filter((k) => !busy.has(k)),
          range: span(i, hi).filter((k) => !busy.has(k)),
          discarded: outside(lo, hi),
        }
      }
      const fronts = () => {
        const p: Record<string, number> = {}
        if (i <= mid) p.i = i
        if (j <= hi) p.j = j
        return p
      }

      snap(
        7,
        `Merge ${list(lo, mid)} with ${list(mid + 1, hi)}: start at the front of each half.`,
        { current: [i], compare: [j], ...around([i, j]) },
        { pointers: fronts() },
      )

      while (i <= mid && j <= hi) {
        comparisons++
        const takeLeft = a[i] <= a[j]
        snap(
          9,
          takeLeft
            ? a[i] === a[j]
              ? `Compare ${a[i]} and ${a[j]}: they are equal, so take the left one to keep equal values in order.`
              : `Compare ${a[i]} and ${a[j]}: ${a[i]} from the left half is smaller.`
            : `Compare ${a[i]} and ${a[j]}: ${a[j]} from the right half is smaller.`,
          { current: [i], compare: [j], ...around([i, j]) },
          { pointers: fronts() },
        )
        if (takeLeft) {
          // The left front is already in the next output place: nothing moves.
          i++
          writes++
          snap(10, `Take ${a[i - 1]}. It is already in the next place, so it stays where it is.`, { swap: [i - 1], ...around([i - 1]) }, { pointers: fronts() })
        } else {
          // Slide the right front left to position i; the rest of the left half shifts one place right.
          const [value] = a.splice(j, 1)
          const [id] = ids.splice(j, 1)
          a.splice(i, 0, value)
          ids.splice(i, 0, id)
          const shifted = mid - i + 1
          i++
          mid++
          j++
          writes++
          snap(
            11,
            `Take ${value}. It slides left into the next place, and the ${plural(shifted, 'value', 'values')} still waiting in the left half ${shifted === 1 ? 'shifts' : 'shift'} one place right.`,
            { swap: [i - 1], ...around([i - 1]) },
            { pointers: fronts() },
          )
        }
      }

      // Whatever is left of one half already sits in order right after the merged part.
      const rest = i <= mid ? span(i, mid) : span(j, hi)
      writes += rest.length
      const restValues = rest.map((k) => a[k]).join(', ')
      i = hi + 1
      snap(
        12,
        j > hi
          ? `The right half is used up, so the rest of the left half (${restValues}) follows as it is.`
          : `The left half is used up, so the rest of the right half (${restValues}) follows as it is.`,
        { swap: rest, ...around(rest) },
      )
      snap(13, `Indexes ${lo} to ${hi} now hold one sorted run: ${list(lo, hi)}.`, { visited: span(lo, hi), discarded: outside(lo, hi) })
    }

    const sort = (lo: number, hi: number) => {
      depth++
      if (lo >= hi) {
        snap(1, `${a[lo]} is a piece of one value, so it is already sorted.`, { range: [lo], discarded: outside(lo, hi) }, { pointers: { lo } })
        depth--
        return
      }
      const mid = Math.floor((lo + hi) / 2)
      const pointers = { lo, mid, hi }
      snap(
        2,
        `Split indexes ${lo} to ${hi} at the middle, index ${mid}: the left half is ${list(lo, mid)} and the right half is ${list(mid + 1, hi)}.`,
        { range: span(lo, hi), discarded: outside(lo, hi) },
        { pointers, split: mid },
      )
      snap(3, `Sort the left half first: ${list(lo, mid)}.`, { range: span(lo, mid), discarded: outside(lo, mid) }, { pointers })
      sort(lo, mid)
      snap(4, `Now sort the right half: ${list(mid + 1, hi)}.`, { range: span(mid + 1, hi), discarded: outside(mid + 1, hi) }, { pointers })
      sort(mid + 1, hi)
      snap(
        5,
        `Both halves are sorted: ${list(lo, mid)} and ${list(mid + 1, hi)}. Merge them into one run.`,
        { range: span(lo, hi), discarded: outside(lo, hi) },
        { pointers, split: mid },
      )
      merge(lo, mid, hi)
      depth--
    }

    sort(0, n - 1)

    sortedFrom = 0
    snap(null, `Sorted with ${plural(comparisons, 'comparison', 'comparisons')} and ${plural(writes, 'write', 'writes')}.`, undefined)
    return a
  },
}
