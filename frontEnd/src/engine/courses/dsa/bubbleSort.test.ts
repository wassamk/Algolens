import { describe, expect, it } from 'vitest'
import { collect } from '../../collect'
import { bubbleSort } from './bubbleSort'

const run = (input: number[]) => collect(bubbleSort, input)

describe('bubble sort module', () => {
  it.each(bubbleSort.presets.map((p) => [p.label, p.input] as const))('sorts the "%s" example', (_label, input) => {
    const trace = run(input)
    const sorted = [...input].sort((a, b) => a - b)
    expect(trace.result).toEqual(sorted)
    expect(trace.truncated).toBe(false)
    // The last frame shows the sorted array with everything marked final.
    expect(trace.steps.at(-1)?.state).toMatchObject({ values: sorted, sortedFrom: 0 })
  })

  it('marks the current element and the one it is compared with separately', () => {
    const compares = run([3, 1, 2]).steps.filter((s) => s.line === 3)
    expect(compares[0].marks).toEqual({ current: [0], compare: [1] })
    expect(compares[1].marks).toEqual({ current: [1], compare: [2] })
  })

  it('keeps each value tied to its id so bars can slide when they swap', () => {
    const input = [23, 9, 23, 41, 9, 32]
    for (const { state } of run(input).steps) {
      expect(state.ids).toHaveLength(input.length)
      // Every id still points at the value it started with.
      state.ids!.forEach((id, k) => expect(state.values[k]).toBe(input[id]))
    }
  })

  it('stops after one pass on sorted input (best case)', () => {
    const trace = run([1, 2, 3, 4, 5])
    expect(trace.steps.at(-1)?.metrics).toEqual({ pass: 1, comparisons: 4, swaps: 0 })
  })

  it('does n(n−1)/2 comparisons and swaps on reversed input (worst case)', () => {
    const trace = run([5, 4, 3, 2, 1])
    expect(trace.steps.at(-1)?.metrics).toMatchObject({ comparisons: 10, swaps: 10 })
  })

  it('keeps every step as an independent snapshot', () => {
    const trace = run([3, 1, 2])
    expect(trace.steps[0].state.values).toEqual([3, 1, 2])
    expect(trace.steps.at(-1)?.state.values).toEqual([1, 2, 3])
  })

  it('points every step at a real pseudocode line', () => {
    const lines = bubbleSort.meta.pseudocode.length
    for (const step of run([9, 4, 7, 1, 8]).steps) {
      if (step.line !== null) expect(step.line).toBeLessThan(lines)
    }
  })

  it('validates custom input', () => {
    expect(bubbleSort.parseInput('5, 3 8')).toEqual({ ok: true, input: [5, 3, 8] })
    expect(bubbleSort.parseInput('5')).toMatchObject({ ok: false })
    expect(bubbleSort.parseInput('5, x, 2')).toMatchObject({ ok: false })
    expect(bubbleSort.parseInput('5, 0, 2')).toMatchObject({ ok: false })
    expect(bubbleSort.parseInput(Array(17).fill('1').join(','))).toMatchObject({ ok: false })
  })
})

describe('collect', () => {
  it('truncates at the step cap instead of running on', () => {
    const trace = collect(bubbleSort, [9, 8, 7, 6, 5, 4, 3, 2, 1], 10)
    expect(trace.steps).toHaveLength(10)
    expect(trace).toMatchObject({ truncated: true, result: null })
  })
})
