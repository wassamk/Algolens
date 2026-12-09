import { describe, expect, it } from 'vitest'
import { collect } from '../../collect'
import { binarySearch, type SearchInput } from './binarySearch'

const run = (values: number[], target: number) => collect(binarySearch, { values, target })
const list = [4, 9, 15, 22, 28, 35, 41, 47, 53, 60, 66, 72, 79, 85, 93]

describe('binary search module', () => {
  it.each(binarySearch.presets.map((p) => [p.label, p.input] as const))('answers the "%s" example', (_label, input: SearchInput) => {
    const trace = run(input.values, input.target)
    expect(trace.truncated).toBe(false)
    if (input.values.includes(input.target)) expect(input.values[trace.result!]).toBe(input.target)
    else expect(trace.result).toBe(-1)
  })

  it('finds every value of the list, and only reports -1 for values that are missing', () => {
    list.forEach((v, i) => expect(run(list, v).result).toBe(i))
    for (const missing of [1, 5, 50, 99]) expect(run(list, missing).result).toBe(-1)
  })

  it('finds the middle value with one comparison (best case)', () => {
    const trace = run(list, 47)
    expect(trace.result).toBe(7)
    expect(trace.steps.at(-1)?.metrics).toMatchObject({ comparisons: 1 })
    expect(trace.steps.at(-1)?.marks).toMatchObject({ found: [7] })
  })

  it('needs at most ⌊log2 n⌋ + 1 comparisons', () => {
    const limit = Math.floor(Math.log2(list.length)) + 1
    for (const target of [...list, 1, 50, 99]) {
      expect(run(list, target).steps.at(-1)?.metrics?.comparisons).toBeLessThanOrEqual(limit)
    }
  })

  it('narrows the range every round and marks the rest as ruled out', () => {
    const trace = run(list, 66)
    const sizes = trace.steps.filter((s) => s.line === 1).map((s) => s.metrics!.remaining)
    sizes.slice(1).forEach((size, k) => expect(size).toBeLessThan(sizes[k]))
    for (const step of trace.steps) {
      const { range = [], discarded = [] } = step.marks ?? {}
      expect(range.filter((k) => discarded.includes(k))).toEqual([])
    }
  })

  it('shows the low, mid and high pointers when picking the middle', () => {
    const pick = run(list, 66).steps.find((s) => s.line === 2)!
    expect(pick.state.pointers).toEqual({ low: 0, mid: 7, high: 14 })
    expect(pick.marks?.mid).toEqual([7])
  })

  it('ends with an empty window when the target is missing', () => {
    const last = run([10, 20, 30], 25).steps.at(-1)!
    expect(last).toMatchObject({ line: 7, metrics: { remaining: 0 } })
    expect(last.state.window!.from).toBeGreaterThan(last.state.window!.to)
  })

  it('starts unlit, then lights up the whole list', () => {
    const [first, second] = run(list, 66).steps
    expect(first.marks).toBeUndefined()
    expect(second.marks).toEqual({ range: list.map((_, k) => k) })
  })

  it('fences off the middle, blinks the kept half, then zooms in on it', () => {
    const steps = run(list, 66).steps
    const pick = steps.findIndex((s) => s.line === 2)
    const [picked, compared, moved] = steps.slice(pick, pick + 3)
    expect(picked.state.split).toBe(7)
    expect(compared).toMatchObject({ line: 4, marks: { mid: [7], blink: [8, 9, 10, 11, 12, 13, 14], discarded: [0, 1, 2, 3, 4, 5, 6] } })
    expect(moved).toMatchObject({ line: 5, state: { window: { from: 8, to: 14 } } })
    expect(moved.state.split).toBeUndefined()
  })

  it('keeps the left half when the middle is too large', () => {
    const steps = run(list, 15).steps
    const compared = steps.find((s) => s.line === 4)!
    expect(compared.marks?.blink).toEqual([0, 1, 2, 3, 4, 5, 6])
    expect(steps.find((s) => s.line === 6)?.state.window).toEqual({ from: 0, to: 6 })
  })

  it('works on a single value', () => {
    expect(run([7], 7).result).toBe(0)
    expect(run([7], 3).result).toBe(-1)
  })

  it('points every step at a real pseudocode line', () => {
    const lines = binarySearch.meta.pseudocode.length
    for (const target of [4, 50, 93]) {
      for (const step of run(list, target).steps) {
        if (step.line !== null) expect(step.line).toBeLessThan(lines)
      }
    }
  })

  it('validates custom input and sorts the list', () => {
    expect(binarySearch.parseInput('9, 3 5', '5')).toEqual({ ok: true, input: { values: [3, 5, 9], target: 5 } })
    expect(binarySearch.parseInput('', '5')).toMatchObject({ ok: false })
    expect(binarySearch.parseInput('5, x', '5')).toMatchObject({ ok: false })
    expect(binarySearch.parseInput('5, 0', '5')).toMatchObject({ ok: false })
    expect(binarySearch.parseInput('5, 6', '')).toMatchObject({ ok: false })
    expect(binarySearch.parseInput('5, 6', '2.5')).toMatchObject({ ok: false })
    expect(binarySearch.parseInput(Array(17).fill('1').join(','), '1')).toMatchObject({ ok: false })
  })

  it('makes random inputs that are sorted and round-trip through the input boxes', () => {
    for (let k = 0; k < 20; k++) {
      const input = binarySearch.randomInput(10)
      expect(input.values).toEqual([...input.values].sort((a, b) => a - b))
      expect(binarySearch.parseInput(binarySearch.formatInput(input), binarySearch.formatExtra!(input))).toEqual({ ok: true, input })
    }
  })
})
