import { describe, expect, it } from 'vitest'
import { collect } from '../../collect'
import { insertionSort } from './insertionSort'

const run = (input: number[]) => collect(insertionSort, input)

describe('insertion sort module', () => {
  it.each(insertionSort.presets.map((p) => [p.label, p.input] as const))('sorts the "%s" example', (_label, input) => {
    const trace = run(input)
    const sorted = [...input].sort((a, b) => a - b)
    expect(trace.result).toEqual(sorted)
    expect(trace.truncated).toBe(false)
    // The last frame shows the sorted array with everything marked final.
    expect(trace.steps.at(-1)?.state).toMatchObject({ values: sorted, sortedFrom: 0 })
  })

  it('marks the key, the value it is compared with and the sorted part separately', () => {
    const steps = run([3, 1, 2]).steps
    const compares = steps.filter((s) => s.line === 3)
    expect(compares[0].marks).toEqual({ current: [1], compare: [0] })
    // Pass 2: the key 2 is compared with 3, while 1 stays marked as the sorted part.
    expect(compares[1].marks).toEqual({ current: [2], compare: [1], range: [0] })
    expect(steps.find((s) => s.line === 4)?.marks).toEqual({ swap: [0, 1] })
  })

  it('keeps sortedFrom at n until the end, since the sorted part is a prefix', () => {
    const steps = run([4, 2, 3, 1]).steps
    for (const step of steps.slice(0, -1)) expect(step.state.sortedFrom).toBe(4)
  })

  it('keeps each value tied to its id so bars can slide when the key moves', () => {
    const input = [23, 9, 23, 41, 9, 32]
    for (const { state } of run(input).steps) {
      expect(state.ids).toHaveLength(input.length)
      // Every id still points at the value it started with.
      state.ids!.forEach((id, k) => expect(state.values[k]).toBe(input[id]))
    }
  })

  it('does n − 1 comparisons and no shifts on sorted input (best case)', () => {
    const trace = run([1, 2, 3, 4, 5])
    expect(trace.steps.at(-1)?.metrics).toEqual({ pass: 4, comparisons: 4, shifts: 0 })
  })

  it('does n(n−1)/2 comparisons and shifts on reversed input (worst case)', () => {
    const trace = run([5, 4, 3, 2, 1])
    expect(trace.steps.at(-1)?.metrics).toMatchObject({ comparisons: 10, shifts: 10 })
  })

  it('is stable: equal values keep their original order', () => {
    const input = [23, 9, 23, 41, 9, 32, 41, 15]
    const last = run(input).steps.at(-1)!.state
    for (let k = 1; k < input.length; k++) {
      if (last.values[k] === last.values[k - 1]) expect(last.ids![k]).toBeGreaterThan(last.ids![k - 1])
    }
  })

  it('keeps every step as an independent snapshot', () => {
    const trace = run([3, 1, 2])
    expect(trace.steps[0].state.values).toEqual([3, 1, 2])
    expect(trace.steps.at(-1)?.state.values).toEqual([1, 2, 3])
  })

  it('points every step at a real pseudocode line and explains it', () => {
    const lines = insertionSort.meta.pseudocode.length
    for (const step of run([9, 4, 7, 1, 8]).steps) {
      if (step.line !== null) expect(step.line).toBeLessThan(lines)
      expect(step.note.length).toBeGreaterThan(0)
    }
  })

  it('validates custom input', () => {
    expect(insertionSort.parseInput('5, 3 8')).toEqual({ ok: true, input: [5, 3, 8] })
    expect(insertionSort.parseInput('5')).toMatchObject({ ok: false })
    expect(insertionSort.parseInput('5, x, 2')).toMatchObject({ ok: false })
    expect(insertionSort.parseInput('5, 0, 2')).toMatchObject({ ok: false })
    expect(insertionSort.parseInput('5, 100, 2')).toMatchObject({ ok: false })
    expect(insertionSort.parseInput(Array(17).fill('1').join(','))).toMatchObject({ ok: false })
  })

  it('keeps random input within the size and value limits', () => {
    expect(insertionSort.randomInput(1)).toHaveLength(2)
    expect(insertionSort.randomInput(40)).toHaveLength(16)
    for (const v of insertionSort.randomInput(10)) {
      expect(Number.isInteger(v) && v >= 1 && v <= 99).toBe(true)
    }
  })
})
