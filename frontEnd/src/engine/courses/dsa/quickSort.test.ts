import { describe, expect, it } from 'vitest'
import { collect } from '../../collect'
import { quickSort } from './quickSort'

const run = (input: number[]) => collect(quickSort, input)

describe('quick sort module', () => {
  it.each(quickSort.presets.map((p) => [p.label, p.input] as const))('sorts the "%s" example', (_label, input) => {
    const trace = run(input)
    const sorted = [...input].sort((a, b) => a - b)
    expect(trace.result).toEqual(sorted)
    expect(trace.truncated).toBe(false)
    // The last frame shows the sorted array with everything marked final.
    expect(trace.steps.at(-1)?.state).toMatchObject({ values: sorted, sortedFrom: 0 })
    // Until then nothing is marked final through sortedFrom.
    expect(trace.steps.slice(0, -1).every((s) => s.state.sortedFrom === input.length)).toBe(true)
  })

  it('keeps each value tied to its id so bars can slide when they swap', () => {
    const input = [23, 9, 23, 41, 9, 32, 41, 15]
    for (const { state } of run(input).steps) {
      expect(state.ids).toHaveLength(input.length)
      // Every id still points at the value it started with.
      state.ids!.forEach((id, k) => expect(state.values[k]).toBe(input[id]))
    }
  })

  it('puts each pivot at its final sorted index after a partition', () => {
    for (const input of [[34, 12, 52, 8, 41, 27, 60, 19], [23, 9, 23, 41, 9, 32, 41, 15], [5, 4, 3, 2, 1]]) {
      const sorted = [...input].sort((a, b) => a - b)
      const placed = run(input).steps.filter((s) => s.line === 8 && !s.marks?.swap)
      expect(placed.length).toBeGreaterThan(0)
      for (const { state, marks } of placed) {
        const at = state.pointers!.pivot
        expect(state.values[at]).toBe(sorted[at])
        // Every position marked final holds its sorted value.
        for (const k of marks?.sorted ?? []) expect(state.values[k]).toBe(sorted[k])
      }
    }
  })

  it('marks the pivot, j and the small side, with pointers for i, j and the pivot', () => {
    const compares = run([3, 1, 2]).steps.filter((s) => s.line === 5)
    // 3 > 2: nothing on the small side yet.
    expect(compares[0].marks).toMatchObject({ current: [0], blink: [2] })
    expect(compares[0].state.pointers).toEqual({ i: 0, j: 0, pivot: 2 })
    // 1 ≤ 2 after 3 was skipped: i is still at 0.
    expect(compares[1].marks).toMatchObject({ current: [1], blink: [2] })
    expect(compares[1].state.pointers).toEqual({ i: 0, j: 1, pivot: 2 })
  })

  it('does n(n−1)/2 comparisons on sorted input (worst case for a last-value pivot)', () => {
    const input = Array.from({ length: 16 }, (_, k) => k + 1)
    const trace = run(input)
    expect(trace.truncated).toBe(false)
    expect(trace.steps.at(-1)?.metrics).toMatchObject({ comparisons: 120, swaps: 0, partitions: 15 })
    // The deepest call is one level per value removed.
    expect(Math.max(...trace.steps.map((s) => s.metrics!.depth))).toBe(16)
    expect(trace.steps.length).toBeLessThan(1000)
  })

  it('keeps every step as an independent snapshot', () => {
    const trace = run([3, 1, 2])
    expect(trace.steps[0].state.values).toEqual([3, 1, 2])
    expect(trace.steps.at(-1)?.state.values).toEqual([1, 2, 3])
  })

  it('points every step at a real pseudocode line', () => {
    const lines = quickSort.meta.pseudocode.length
    for (const step of run([9, 4, 7, 1, 8, 4, 2]).steps) {
      if (step.line !== null) expect(step.line).toBeLessThan(lines)
    }
  })

  it('validates custom input', () => {
    expect(quickSort.parseInput('5, 3 8')).toEqual({ ok: true, input: [5, 3, 8] })
    expect(quickSort.parseInput('5')).toMatchObject({ ok: false })
    expect(quickSort.parseInput('5, x, 2')).toMatchObject({ ok: false })
    expect(quickSort.parseInput('5, 0, 2')).toMatchObject({ ok: false })
    expect(quickSort.parseInput('5, 100, 2')).toMatchObject({ ok: false })
    expect(quickSort.parseInput(Array(17).fill('1').join(','))).toMatchObject({ ok: false })
  })

  it('keeps random input within the limits', () => {
    expect(quickSort.randomInput(1)).toHaveLength(2)
    expect(quickSort.randomInput(40)).toHaveLength(16)
    for (const v of quickSort.randomInput(10)) {
      expect(Number.isInteger(v) && v >= 1 && v <= 99).toBe(true)
    }
  })
})
