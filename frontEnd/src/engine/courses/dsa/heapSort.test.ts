import { describe, expect, it } from 'vitest'
import { collect } from '../../collect'
import { heapSort } from './heapSort'

const run = (input: number[]) => collect(heapSort, input)

// Every parent at least as large as its children, within the first `size` values.
const isMaxHeap = (values: number[], size = values.length) =>
  values.slice(0, size).every((v, i) => (2 * i + 1 >= size || v >= values[2 * i + 1]) && (2 * i + 2 >= size || v >= values[2 * i + 2]))

describe('heap sort module', () => {
  it.each(heapSort.presets.map((p) => [p.label, p.input] as const))('sorts the "%s" example', (_label, input) => {
    const trace = run(input)
    const sorted = [...input].sort((a, b) => a - b)
    expect(trace.result).toEqual(sorted)
    expect(trace.truncated).toBe(false)
    // The last frame shows the sorted array with everything marked final.
    expect(trace.steps.at(-1)?.state).toMatchObject({ values: sorted, sortedFrom: 0 })
  })

  it('sorts every size from 2 to 16 in well under the step cap', () => {
    for (let n = 2; n <= 16; n++) {
      const input = heapSort.randomInput(n)
      const trace = run(input)
      expect(trace.result).toEqual([...input].sort((a, b) => a - b))
      expect(trace.steps.length).toBeLessThan(500)
    }
  })

  it('keeps each value tied to its id so bars can slide when they swap', () => {
    const input = [23, 9, 23, 41, 9, 32, 41, 15]
    for (const { state } of run(input).steps) {
      expect(state.ids).toHaveLength(input.length)
      // Every id still points at the value it started with.
      state.ids!.forEach((id, k) => expect(state.values[k]).toBe(input[id]))
    }
  })

  it('has a max-heap when the build phase ends', () => {
    for (const preset of heapSort.presets) {
      const built = run(preset.input).steps.find((s) => s.line === 2)
      expect(built).toBeTruthy()
      expect(isMaxHeap(built!.state.values)).toBe(true)
      expect(built!.state.values[0]).toBe(Math.max(...preset.input))
      expect(built!.state.sortedFrom).toBe(preset.input.length)
    }
  })

  it('keeps the part before sortedFrom a heap after every sift-down', () => {
    const steps = run([34, 12, 52, 8, 41, 27, 60, 19, 5, 47]).steps
    // After each swap to the end, everything from sortedFrom on is sorted and no smaller than the heap.
    for (const s of steps.filter((step) => step.line === 3)) {
      const tail = s.state.values.slice(s.state.sortedFrom)
      expect(tail).toEqual([...tail].sort((a, b) => a - b))
      if (s.state.sortedFrom > 0) expect(Math.max(...s.state.values.slice(0, s.state.sortedFrom))).toBeLessThanOrEqual(tail[0])
    }
    // Each sift in the extract phase ends at line 7 (no children) or 9 (parent already largest), with the heap repaired.
    const extractSifts = steps.filter((s, k) => (s.line === 7 || s.line === 9) && steps.slice(0, k).some((p) => p.line === 2))
    for (const s of extractSifts) expect(isMaxHeap(s.state.values, s.state.sortedFrom)).toBe(true)
  })

  it('only ever grows the sorted part', () => {
    const steps = run([64, 55, 47, 38, 29, 21, 13, 6, 3, 90]).steps
    for (let k = 1; k < steps.length; k++) {
      expect(steps[k].state.sortedFrom).toBeLessThanOrEqual(steps[k - 1].state.sortedFrom)
    }
  })

  it('marks the parent and its children separately, with the index arithmetic as pointers', () => {
    const compare = run([1, 2, 3]).steps.find((s) => s.line === 8)
    expect(compare?.marks).toEqual({ current: [0], compare: [1, 2] })
    expect(compare?.state.pointers).toEqual({ i: 0, '2i+1': 1, '2i+2': 2 })
  })

  it('counts comparisons and swaps', () => {
    // Build: 1 with 2 and 3 → swap with 3 (2 comparisons, 1 swap), giving [3, 2, 1].
    // Extract: swap 3 to the end, sift 1 against 2 (1 comparison, 1 swap); swap 2 to index 1.
    expect(run([1, 2, 3]).steps.at(-1)?.metrics).toEqual({ heap: 0, comparisons: 3, swaps: 4 })
  })

  it('keeps every step as an independent snapshot', () => {
    const trace = run([3, 1, 2])
    expect(trace.steps[0].state.values).toEqual([3, 1, 2])
    expect(trace.steps.at(-1)?.state.values).toEqual([1, 2, 3])
  })

  it('points every step at a real pseudocode line', () => {
    const lines = heapSort.meta.pseudocode.length
    for (const step of run([9, 4, 7, 1, 8, 3, 6]).steps) {
      if (step.line !== null) expect(step.line).toBeLessThan(lines)
    }
  })

  it('validates custom input', () => {
    expect(heapSort.parseInput('5, 3 8')).toEqual({ ok: true, input: [5, 3, 8] })
    expect(heapSort.parseInput('5')).toMatchObject({ ok: false })
    expect(heapSort.parseInput('5, x, 2')).toMatchObject({ ok: false })
    expect(heapSort.parseInput('5, 0, 2')).toMatchObject({ ok: false })
    expect(heapSort.parseInput('5, 100, 2')).toMatchObject({ ok: false })
    expect(heapSort.parseInput('5, 2.5, 2')).toMatchObject({ ok: false })
    expect(heapSort.parseInput(Array(17).fill('1').join(','))).toMatchObject({ ok: false })
  })

  it('keeps random input within the limits', () => {
    expect(heapSort.randomInput(1)).toHaveLength(2)
    expect(heapSort.randomInput(40)).toHaveLength(16)
    for (const v of heapSort.randomInput(16)) {
      expect(Number.isInteger(v) && v >= 1 && v <= 99).toBe(true)
    }
  })
})
