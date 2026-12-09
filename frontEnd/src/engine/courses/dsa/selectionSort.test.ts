import { describe, expect, it } from 'vitest'
import { collect } from '../../collect'
import { selectionSort } from './selectionSort'

const run = (input: number[]) => collect(selectionSort, input)

describe('selection sort module', () => {
  it.each(selectionSort.presets.map((p) => [p.label, p.input] as const))('sorts the "%s" example', (_label, input) => {
    const trace = run(input)
    const sorted = [...input].sort((a, b) => a - b)
    expect(trace.result).toEqual(sorted)
    expect(trace.truncated).toBe(false)
    // The last frame shows the sorted array with everything marked final.
    const last = trace.steps.at(-1)
    expect(last?.state).toMatchObject({ values: sorted, sortedFrom: 0 })
    expect(last?.marks?.sorted).toEqual(sorted.map((_, k) => k))
  })

  it('marks the position being filled, the value compared and the smallest so far', () => {
    const compares = run([3, 1, 2]).steps.filter((s) => s.line === 3)
    expect(compares[0].marks).toEqual({ compare: [1], visited: [0], current: [0] })
    // 1 became the smallest, so the next comparison is against position 1.
    expect(compares[1].marks).toEqual({ compare: [2], visited: [1], current: [0] })
    expect(compares[1].state.pointers).toEqual({ i: 0, j: 2, min: 1 })
  })

  it('marks the finished prefix as sorted while later passes run', () => {
    const steps = run([3, 1, 2]).steps
    const secondPass = steps.filter((s) => s.metrics?.pass === 2 && s.line === 3)
    expect(secondPass[0].marks).toMatchObject({ current: [1], sorted: [0] })
    // Before the first pass ends nothing is final.
    for (const step of steps.filter((s) => s.metrics?.pass === 1 && s.line !== 0)) {
      expect(step.marks?.sorted).toBeUndefined()
    }
  })

  it('swaps the smallest value into place', () => {
    const swaps = run([3, 1, 2]).steps.filter((s) => s.line === 6)
    expect(swaps[0].marks).toMatchObject({ swap: [0, 1] })
    expect(swaps[0].state.values).toEqual([1, 3, 2])
  })

  it('keeps each value tied to its id so bars can slide when they swap', () => {
    const input = [23, 9, 23, 41, 9, 32]
    for (const { state } of run(input).steps) {
      expect(state.ids).toHaveLength(input.length)
      // Every id still points at the value it started with.
      state.ids!.forEach((id, k) => expect(state.values[k]).toBe(input[id]))
    }
  })

  it('always does n(n−1)/2 comparisons and at most n − 1 swaps', () => {
    for (const input of [[1, 2, 3, 4, 5], [5, 4, 3, 2, 1], [3, 3, 1, 2, 3], ...selectionSort.presets.map((p) => p.input)]) {
      const n = input.length
      const metrics = run(input).steps.at(-1)?.metrics
      expect(metrics?.comparisons).toBe((n * (n - 1)) / 2)
      expect(metrics?.swaps).toBeLessThanOrEqual(n - 1)
      expect(metrics?.pass).toBe(n - 1)
    }
  })

  it('makes no swaps on sorted input', () => {
    expect(run([1, 2, 3, 4, 5]).steps.at(-1)?.metrics).toEqual({ pass: 4, comparisons: 10, swaps: 0 })
  })

  it('keeps every step as an independent snapshot', () => {
    const trace = run([3, 1, 2])
    expect(trace.steps[0].state.values).toEqual([3, 1, 2])
    expect(trace.steps.at(-1)?.state.values).toEqual([1, 2, 3])
  })

  it('points every step at a real pseudocode line and gives it a note', () => {
    const lines = selectionSort.meta.pseudocode.length
    for (const step of run([9, 4, 7, 1, 8]).steps) {
      if (step.line !== null) expect(step.line).toBeLessThan(lines)
      expect(step.note).toBeTruthy()
    }
  })

  it('validates custom input', () => {
    expect(selectionSort.parseInput('5, 3 8')).toEqual({ ok: true, input: [5, 3, 8] })
    expect(selectionSort.parseInput('5')).toMatchObject({ ok: false })
    expect(selectionSort.parseInput('5, x, 2')).toMatchObject({ ok: false })
    expect(selectionSort.parseInput('5, 0, 2')).toMatchObject({ ok: false })
    expect(selectionSort.parseInput('5, 100, 2')).toMatchObject({ ok: false })
    expect(selectionSort.parseInput(Array(17).fill('1').join(','))).toMatchObject({ ok: false })
  })

  it('keeps random input within the limits', () => {
    expect(selectionSort.randomInput(1)).toHaveLength(2)
    expect(selectionSort.randomInput(40)).toHaveLength(16)
    for (const v of selectionSort.randomInput(16)) {
      expect(Number.isInteger(v) && v >= 1 && v <= 99).toBe(true)
    }
  })
})
