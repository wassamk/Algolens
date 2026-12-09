import type { AlgorithmModule } from '../../types.ts'
import type { CellsState } from '../../views.ts'

/*
 * Stable counting sort for small whole numbers (0 to 9 here, so the count array fits on
 * screen): count each value, turn the counts into end positions with a running total,
 * then place values from the right so equal values keep their order.
 * Pseudocode line numbers below match the `line` of each emitted step.
 */

const PSEUDOCODE = [
  'k ← largest value in A', //                 0
  'C ← array of k + 1 zeros', //               1
  'for each x in A', //                         2
  '  C[x] ← C[x] + 1', //                       3
  'for v ← 1 to k', //                          4
  '  C[v] ← C[v] + C[v − 1]', //                5
  'for i ← n − 1 down to 0', //                 6
  '  C[A[i]] ← C[A[i]] − 1', //                 7
  '  B[C[A[i]]] ← A[i]', //                     8
  'return B', //                                9
]

const MIN = 2
const MAX = 12
const VALUE_MAX = 9

const PHASE = { setup: 0, count: 1, prefix: 2, place: 3, done: 4 } as const

export const countingSort: AlgorithmModule<number[], CellsState, number[]> = {
  view: 'cells',
  meta: {
    slug: 'counting-sort',
    name: 'Counting sort',
    course: 'dsa',
    guestAccess: false,
    courseName: 'Data Structures & Algorithms',
    topic: 'Sorting',
    difficulty: 'INTERMEDIATE',
    summary:
      'Sorts small whole numbers without comparing them: it counts how often each value appears, then uses the counts to put every value straight into its place.',
    description: [
      'Most sorting algorithms work by comparing two values at a time. Counting sort never compares values with each other. It works when the values are whole numbers in a small range, say 0 to k, and uses them directly as positions in a second array of counts.',
      'First it counts how many times each value appears. Then it adds the counts up from left to right, so each box holds how many values are less than or equal to its value: that is exactly where the last copy of that value belongs in the output. Finally it walks the input from right to left and drops each value into its place, counting down as it goes.',
      'Walking from the right keeps equal values in their original order, which makes counting sort stable. That matters because radix sort uses counting sort on one digit at a time and relies on it. The cost is O(n + k) time and O(n + k) extra space, so it shines when k is small and becomes wasteful when the values are spread over a large range.',
    ],
    howItWorks: [
      { title: 'Size the count array', body: 'Find the largest value k and make an array of k + 1 zeros, one box per possible value.' },
      { title: 'Count', body: 'Read the input once. For each value, add one to its box in the count array.' },
      { title: 'Add up the counts', body: 'Go through the count array from left to right and add each box to the one before it. Now each box says where the last copy of its value goes.' },
      { title: 'Place from the right', body: 'Read the input backwards. For each value, take one off its box and write the value at that position in the output.' },
      { title: 'Done', body: 'After the last value is placed, the output array is sorted, and equal values are in their original order.' },
    ],
    complexity: { best: 'O(n + k)', average: 'O(n + k)', worst: 'O(n + k)', space: 'O(n + k)' },
    properties: [
      { label: 'Stable', value: 'Yes', hint: 'Placing from the right puts the last copy of a value last, so equal values keep their order.' },
      { label: 'In place', value: 'No', hint: 'It needs a count array of size k + 1 and an output array of size n.' },
      { label: 'Comparisons', value: 'None', hint: 'Values are used as array positions, so it is not limited by the O(n log n) bound for comparison sorts.' },
      { label: 'Input', value: 'Small integers', hint: 'Values must be whole numbers in a known, small range (0 to 9 on this page).' },
    ],
    pseudocode: PSEUDOCODE,
    legend: [
      { mark: 'current', label: 'Reading' },
      { mark: 'compare', label: 'Count being updated' },
      { mark: 'sorted', label: 'Placed in output' },
    ],
    metrics: [
      { key: 'phase', label: 'Phase' },
      { key: 'reads', label: 'Values read' },
      { key: 'placed', label: 'Placed' },
    ],
  },

  presets: [
    { id: 'random', label: 'Random', input: [4, 1, 3, 4, 2, 0, 3, 1] },
    { id: 'duplicates', label: 'Many duplicates', input: [2, 5, 2, 5, 5, 2, 0, 5, 2] },
    { id: 'reversed', label: 'Reversed', input: [9, 8, 7, 6, 5, 4, 3, 2] },
    { id: 'gaps', label: 'Values with gaps', input: [7, 0, 9, 0, 7, 2, 9] },
  ],

  inputLimits: { min: MIN, max: MAX },

  parseInput(text) {
    const parts = text.split(/[\s,]+/).filter(Boolean)
    if (parts.length < MIN) return { ok: false, error: `Enter at least ${MIN} numbers.` }
    if (parts.length > MAX) return { ok: false, error: `Enter at most ${MAX} numbers.` }
    const values = parts.map(Number)
    if (values.some((v) => !Number.isInteger(v) || v < 0 || v > VALUE_MAX)) {
      return { ok: false, error: `Counting sort here takes whole numbers from 0 to ${VALUE_MAX}, separated by commas or spaces.` }
    }
    return { ok: true, input: values }
  },

  formatInput: (input) => input.join(', '),

  randomInput(size) {
    const n = Math.max(MIN, Math.min(MAX, size))
    return Array.from({ length: n }, () => Math.floor(Math.random() * (VALUE_MAX + 1)))
  },

  run(a, emit) {
    const n = a.length
    const k = Math.max(...a)
    const count = Array<number>(k + 1).fill(0)
    const out = Array<number | null>(n).fill(null)
    let phase: number = PHASE.setup
    let reads = 0
    let placed = 0
    const placedAt = new Set<number>()
    const snap = (
      line: number | null,
      note: string,
      marks: { input?: Record<number, string>; count?: Record<number, string>; output?: Record<number, string> } = {},
    ) => {
      const outputMarks: Record<number, string> = {}
      placedAt.forEach((p) => (outputMarks[p] = 'sorted'))
      emit({
        state: {
          rows: [
            { id: 'input', label: 'Input A', cells: [...a], marks: marks.input },
            {
              id: 'count',
              label: phase >= PHASE.prefix ? 'Positions C' : 'Counts C',
              cells: [...count],
              indexLabels: count.map((_, v) => String(v)),
              marks: marks.count,
            },
            { id: 'output', label: 'Output B', cells: [...out], marks: { ...outputMarks, ...marks.output } },
          ],
        },
        line,
        note,
        metrics: { phase, reads, placed },
      })
    }

    snap(null, `Sort ${n} values between 0 and ${VALUE_MAX} without comparing any two of them.`)
    snap(0, `The largest value is ${k}, so there are ${k + 1} possible values: 0 to ${k}.`)
    snap(1, `Make a count array with ${k + 1} boxes, one per value, all starting at 0. The output B is empty for now.`)

    phase = PHASE.count
    for (let i = 0; i < n; i++) {
      const x = a[i]
      reads++
      snap(2, `Read A[${i}] = ${x}.`, { input: { [i]: 'current' } })
      count[x]++
      snap(3, `Add one to box ${x}: ${x} has now been seen ${count[x]} ${count[x] === 1 ? 'time' : 'times'}.`, {
        input: { [i]: 'current' },
        count: { [x]: 'compare' },
      })
    }

    phase = PHASE.prefix
    snap(4, 'Now add the counts up from left to right. Each box will say how many values are less than or equal to its value.')
    for (let v = 1; v <= k; v++) {
      const before = count[v]
      count[v] += count[v - 1]
      snap(5, `Box ${v}: ${before} + ${count[v - 1]} = ${count[v]}, so ${count[v]} ${count[v] === 1 ? 'value is' : 'values are'} less than or equal to ${v}.`, {
        count: { [v - 1]: 'current', [v]: 'compare' },
      })
    }

    phase = PHASE.place
    snap(6, 'Place the values, reading A from right to left so equal values keep their order.')
    for (let i = n - 1; i >= 0; i--) {
      const x = a[i]
      reads++
      count[x]--
      const at = count[x]
      out[at] = x
      placed++
      snap(7, `Read A[${i}] = ${x}. Take one off box ${x}, which gives position ${at}.`, {
        input: { [i]: 'current' },
        count: { [x]: 'compare' },
      })
      placedAt.add(at)
      snap(8, `Write ${x} into B[${at}].`, { input: { [i]: 'current' }, count: { [x]: 'compare' } })
    }

    phase = PHASE.done
    snap(9, `Sorted after reading the input twice (${reads} reads), with no comparisons between values.`)
    return out as number[]
  },
}
