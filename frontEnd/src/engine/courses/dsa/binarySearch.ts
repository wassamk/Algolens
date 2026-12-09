import type { AlgorithmModule } from '../../types.ts'
import type { BarsState } from '../../views.ts'

/*
 * Iterative binary search on a sorted list. Each round looks at the middle of the range
 * that can still hold the target and throws away the half that cannot.
 * Pseudocode line numbers below match the `line` of each emitted step.
 */

const PSEUDOCODE = [
  'low ← 0, high ← n − 1', //                 0
  'while low ≤ high', //                      1
  '  mid ← ⌊(low + high) / 2⌋', //            2
  '  if A[mid] = target: return mid', //      3
  '  else if A[mid] < target', //             4
  '    low ← mid + 1', //                     5
  '  else high ← mid − 1', //                 6
  'return not found', //                      7
]

const MIN = 1
const MAX = 16
const VALUE_MAX = 99

/** The sorted list to search and the value to look for. */
export type SearchInput = { values: number[]; target: number }

const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, k) => from + k)

const parseNumber = (text: string) => {
  const v = Number(text.trim())
  return text.trim() !== '' && Number.isInteger(v) && v >= 1 && v <= VALUE_MAX ? v : null
}

export const binarySearch: AlgorithmModule<SearchInput, BarsState, number> = {
  view: 'bars',
  meta: {
    slug: 'binary-search',
    name: 'Binary search',
    course: 'dsa',
    guestAccess: true,
    courseName: 'Data Structures & Algorithms',
    topic: 'Searching',
    difficulty: 'BEGINNER',
    summary:
      'Finds a value in a sorted list by checking the middle and throwing away the half that cannot contain it, again and again.',
    description: [
      'Binary search finds a value in a sorted list without looking at every element. It checks the value in the middle of the list. If that is the target, it is done. If the middle value is too small, the target can only be in the right half; if it is too large, only in the left half. Either way, half of the list is ruled out with a single comparison.',
      'The search keeps two markers, low and high, around the part of the list that can still hold the target. Every round moves one of them past the middle, so the range halves each time. When the range becomes empty, the target is not in the list.',
      'Halving is what makes it fast: a list of a million sorted values needs at most 20 comparisons. The catch is that the list must already be sorted, and it must allow jumping straight to any position, as an array does. The same idea of halving a range shows up in many other places, from looking up a word in a dictionary to finding a bug with git bisect.',
    ],
    howItWorks: [
      {
        title: 'Start with the whole list',
        body: 'Set low to the first index and high to the last. Everything between them could still be the target.',
      },
      {
        title: 'Look at the middle',
        body: 'Pick the index halfway between low and high (rounding down) and read the value there.',
      },
      {
        title: 'Found it?',
        body: 'If the middle value equals the target, return its index. The search is over.',
      },
      {
        title: 'Throw away half',
        body: 'If the middle value is smaller than the target, move low to just after the middle. If it is larger, move high to just before it.',
      },
      {
        title: 'Repeat or give up',
        body: 'Keep going while low is not past high. Once it is, the range is empty and the target is not in the list.',
      },
    ],
    complexity: { best: 'O(1)', average: 'O(log n)', worst: 'O(log n)', space: 'O(1)' },
    properties: [
      { label: 'Needs sorted input', value: 'Yes', hint: 'Ruling out half the list only works when smaller values are on the left and larger ones on the right.' },
      { label: 'Random access', value: 'Required', hint: 'It jumps straight to the middle, so it suits arrays, not linked lists.' },
      { label: 'In place', value: 'Yes', hint: 'It only keeps two markers and the middle index, no extra copy of the list.' },
      { label: 'Method', value: 'Divide and conquer', hint: 'Each comparison splits the problem in half and keeps only one half.' },
    ],
    pseudocode: PSEUDOCODE,
    legend: [
      { mark: 'mid', label: 'Middle, compared with target' },
      { mark: 'range', label: 'Still in range' },
      { mark: 'blink', label: 'Half that is kept' },
      { mark: 'discarded', label: 'Ruled out' },
      { mark: 'found', label: 'Found' },
    ],
    metrics: [
      { key: 'comparisons', label: 'Comparisons' },
      { key: 'remaining', label: 'Values left' },
    ],
  },

  presets: [
    { id: 'found', label: 'Found', input: { values: [4, 9, 15, 22, 28, 35, 41, 47, 53, 60, 66, 72, 79, 85, 93], target: 66 } },
    { id: 'first-try', label: 'First try (best case)', input: { values: [4, 9, 15, 22, 28, 35, 41, 47, 53, 60, 66, 72, 79, 85, 93], target: 47 } },
    { id: 'missing', label: 'Not in the list', input: { values: [4, 9, 15, 22, 28, 35, 41, 47, 53, 60, 66, 72, 79, 85, 93], target: 50 } },
    { id: 'smallest', label: 'Smallest value', input: { values: [4, 9, 15, 22, 28, 35, 41, 47, 53, 60, 66, 72, 79, 85, 93], target: 4 } },
    { id: 'duplicates', label: 'With duplicates', input: { values: [5, 12, 12, 12, 19, 26, 26, 33, 40], target: 12 } },
  ],

  inputLimits: { min: MIN, max: MAX },

  extraField: { label: 'Target', placeholder: 'e.g. 21' },

  parseInput(text, extra = '') {
    const parts = text.split(/[\s,]+/).filter(Boolean)
    if (parts.length < MIN) return { ok: false, error: `Enter at least ${MIN} number.` }
    if (parts.length > MAX) return { ok: false, error: `Enter at most ${MAX} numbers.` }
    const values = parts.map(parseNumber)
    if (values.some((v) => v === null)) {
      return { ok: false, error: `Use whole numbers from 1 to ${VALUE_MAX}, separated by commas or spaces.` }
    }
    const target = parseNumber(extra)
    if (target === null) return { ok: false, error: `Enter a target: a whole number from 1 to ${VALUE_MAX}.` }
    // Binary search only works on sorted input, so sort the list rather than reject it.
    return { ok: true, input: { values: (values as number[]).sort((a, b) => a - b), target } }
  },

  formatInput: (input) => input.values.join(', '),
  formatExtra: (input) => String(input.target),

  randomInput(size) {
    const n = Math.max(MIN, Math.min(MAX, size))
    const pool = new Set<number>()
    while (pool.size < n) pool.add(3 + Math.floor(Math.random() * 95))
    const values = [...pool].sort((a, b) => a - b)
    // Most of the time pick a value that is there; sometimes one that is not.
    let target = values[Math.floor(Math.random() * n)]
    if (Math.random() < 0.3) {
      do {
        target = 1 + Math.floor(Math.random() * VALUE_MAX)
      } while (pool.has(target))
    }
    return { values, target }
  },

  /*
   * Each round is four frames:
   *   1. the range is lit up                      (line 1)
   *   2. the middle is picked and fenced off      (line 2)
   *   3. compare: the half that is kept blinks    (line 4)
   *   4. the other half and the middle leave the screen on their side,
   *      and the view zooms in on what is left    (line 5 or 6)
   * The view does the sliding and zooming from `window`; see BarsView.
   */
  run({ values, target }, emit) {
    const n = values.length
    let low = 0
    let high = n - 1
    let comparisons = 0
    const snap = (
      line: number | null,
      note: string,
      marks: Record<string, number[]> | undefined,
      extra: { pointers?: Record<string, number>; split?: number } = {},
    ) =>
      emit({
        state: { values: [...values], sortedFrom: n, window: { from: low, to: high }, pointers: { low, high }, ...extra },
        line,
        note,
        marks,
        metrics: { comparisons, remaining: Math.max(0, high - low + 1) },
      })
    const plural = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`

    snap(null, `Look for ${target} in a sorted list of ${plural(n, 'value', 'values')}. Binary search only works because the list is sorted.`, undefined, { pointers: {} })
    snap(0, `Start with the whole list: low is index 0 and high is index ${n - 1}. Every value could still be the target.`, { range: range(0, n - 1) })

    while (low <= high) {
      const mid = Math.floor((low + high) / 2)
      const left = high - low + 1
      const others = range(low, high).filter((k) => k !== mid)
      snap(1, `low (${low}) is not past high (${high}), so ${plural(left, 'value is', 'values are')} still in range.`, { range: range(low, high) })
      snap(2, `The middle of ${low} and ${high} is index ${mid}, which holds ${values[mid]}.`, { mid: [mid], range: others }, {
        pointers: { low, mid, high },
        split: mid,
      })

      comparisons++
      if (values[mid] === target) {
        snap(3, `${values[mid]} equals the target. Found ${target} at index ${mid} after ${plural(comparisons, 'comparison', 'comparisons')}.`, {
          found: [mid],
          discarded: others,
        }, { pointers: { mid } })
        return mid
      }

      const goRight = values[mid] < target
      const kept = goRight ? range(mid + 1, high) : range(low, mid - 1)
      const dropped = goRight ? range(low, mid - 1) : range(mid + 1, high)
      snap(
        4,
        goRight
          ? `${values[mid]} is smaller than ${target}, so the target can only be on the right of the middle.`
          : `${values[mid]} is larger than ${target}, so the target can only be on the left of the middle.`,
        { mid: [mid], blink: kept, discarded: dropped },
        { pointers: { low, mid, high }, split: mid },
      )

      if (goRight) low = mid + 1
      else high = mid - 1
      const ruledOut = plural(dropped.length + 1, 'value', 'values')
      snap(
        goRight ? 5 : 6,
        low > high
          ? `Move ${goRight ? 'low' : 'high'} past the middle. That rules out the last ${ruledOut}.`
          : `Move ${goRight ? 'low' : 'high'} to index ${goRight ? low : high}. The middle and the ${goRight ? 'left' : 'right'} side (${ruledOut}) are ruled out.`,
        { range: range(low, high) },
      )
    }

    snap(1, `low (${low}) is now past high (${high}), so the range is empty.`, undefined, { pointers: {} })
    snap(7, `${target} is not in the list. It took ${plural(comparisons, 'comparison', 'comparisons')} to be sure.`, undefined, { pointers: {} })
    return -1
  },
}
