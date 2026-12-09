import { describe, expect, it } from 'vitest'
import { collect, MAX_STEPS } from '../../collect'
import { mergeSort } from './mergeSort'

const run = (input: number[]) => collect(mergeSort, input)

describe('merge sort module', () => {
  it.each(mergeSort.presets.map((p) => [p.label, p.input] as const))('sorts the "%s" example', (_label, input) => {
    const trace = run(input)
    const sorted = [...input].sort((a, b) => a - b)
    expect(trace.result).toEqual(sorted)
    expect(trace.truncated).toBe(false)
    // The last frame shows the sorted array with everything marked final.
    expect(trace.steps.at(-1)?.state).toMatchObject({ values: sorted, sortedFrom: 0 })
  })

  it('sorts random inputs of every allowed size', () => {
    for (let k = 0; k < 60; k++) {
      const input = mergeSort.randomInput(2 + (k % 15))
      expect(run(input).result).toEqual([...input].sort((a, b) => a - b))
    }
  })

  it('keeps each value tied to its id so bars can slide into place', () => {
    const input = [23, 9, 23, 41, 9, 32, 41, 15]
    for (const { state } of run(input).steps) {
      expect(state.ids).toHaveLength(input.length)
      // Every id still points at the value it started with.
      state.ids!.forEach((id, k) => expect(state.values[k]).toBe(input[id]))
    }
  })

  it('is stable: equal values keep their original order', () => {
    const input = [23, 9, 23, 41, 9, 32, 41, 15, 9]
    const last = run(input).steps.at(-1)!.state
    for (let k = 1; k < input.length; k++) {
      if (last.values[k] === last.values[k - 1]) expect(last.ids![k]).toBeGreaterThan(last.ids![k - 1])
    }
  })

  it('marks the two fronts while comparing them', () => {
    const compare = run([3, 1]).steps.find((s) => s.line === 9)!
    expect(compare.marks).toMatchObject({ current: [0], compare: [1] })
    expect(compare.state.pointers).toEqual({ i: 0, j: 1 })
  })

  it('splits at the middle and dims everything outside the range', () => {
    const steps = run([8, 6, 4, 2, 1]).steps
    const first = steps.find((s) => s.line === 2)!
    expect(first.state).toMatchObject({ split: 2, pointers: { lo: 0, mid: 2, hi: 4 } })
    expect(first.state.window).toBeUndefined()
    const inner = steps.filter((s) => s.line === 2)[1]
    expect(inner.marks).toEqual({ range: [0, 1, 2], discarded: [3, 4] })
  })

  it.each([
    ['sorted', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]],
    ['reversed', [16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]],
    ['reversed, odd length', [9, 8, 7, 6, 5, 4, 3, 2, 1]],
  ])('does at most n·log₂(n) comparisons on %s input', (_label, input) => {
    const n = input.length
    const metrics = run(input).steps.at(-1)!.metrics!
    expect(metrics.comparisons).toBeLessThanOrEqual(n * Math.log2(n))
    // Every value is written once per level: 16 values make 4 levels, 9 values split 9 → 5 + 4 → … add up to 29.
    expect(metrics.writes).toBe(n === 16 ? 64 : 29)
  })

  it('keeps every step as an independent snapshot', () => {
    const trace = run([3, 1, 2])
    expect(trace.steps[0].state.values).toEqual([3, 1, 2])
    expect(trace.steps.at(-1)?.state.values).toEqual([1, 2, 3])
  })

  it('points every step at a real pseudocode line and explains it', () => {
    const lines = mergeSort.meta.pseudocode.length
    for (const step of run([9, 4, 7, 1, 8, 4, 2]).steps) {
      if (step.line !== null) expect(step.line).toBeLessThan(lines)
      expect(step.note.length).toBeGreaterThan(0)
    }
  })

  it('stays well under the step cap for the largest input', () => {
    const trace = run(mergeSort.randomInput(16))
    expect(trace.truncated).toBe(false)
    expect(trace.steps.length).toBeLessThan(MAX_STEPS / 5)
  })

  it('validates custom input', () => {
    expect(mergeSort.parseInput('5, 3 8')).toEqual({ ok: true, input: [5, 3, 8] })
    expect(mergeSort.parseInput('5')).toMatchObject({ ok: false })
    expect(mergeSort.parseInput('5, x, 2')).toMatchObject({ ok: false })
    expect(mergeSort.parseInput('5, 0, 2')).toMatchObject({ ok: false })
    expect(mergeSort.parseInput('5, 100, 2')).toMatchObject({ ok: false })
    expect(mergeSort.parseInput(Array(17).fill('1').join(','))).toMatchObject({ ok: false })
  })

  it('keeps random input within the limits', () => {
    expect(mergeSort.randomInput(1)).toHaveLength(2)
    expect(mergeSort.randomInput(40)).toHaveLength(16)
    for (const v of mergeSort.randomInput(16)) {
      expect(Number.isInteger(v) && v >= 1 && v <= 99).toBe(true)
    }
  })
})
