import { describe, expect, it } from 'vitest'
import { collect } from '../../collect'
import { bubbleSort } from './bubbleSort'
import { cocktailSort } from './cocktailSort'

const run = (input: number[]) => collect(cocktailSort, input)

describe('cocktail sort module', () => {
  it.each(cocktailSort.presets.map((p) => [p.label, p.input] as const))('sorts the "%s" example', (_label, input) => {
    const trace = run(input)
    const sorted = [...input].sort((a, b) => a - b)
    expect(trace.result).toEqual(sorted)
    expect(trace.truncated).toBe(false)
    expect(trace.steps.at(-1)?.state).toMatchObject({ values: sorted, sortedFrom: 0 })
  })

  it('sorts random inputs', () => {
    for (let k = 0; k < 30; k++) {
      const input = cocktailSort.randomInput(2 + (k % 15))
      expect(run(input).result).toEqual([...input].sort((a, b) => a - b))
    }
  })

  it('moves a small value from the end to the front in one backward sweep', () => {
    const trace = run([12, 18, 25, 31, 6])
    // Sweep 1 (forward) does nothing useful for 6; sweep 2 (backward) carries it home.
    const afterSweep2 = trace.steps.find((s) => s.line === 7)!
    expect(afterSweep2.state.values[0]).toBe(6)
    expect(afterSweep2.metrics?.pass).toBe(2)
  })

  it('needs fewer sweeps than bubble sort needs passes for a "turtle"', () => {
    const input = [12, 18, 25, 31, 40, 47, 55, 6]
    const sweeps = run(input).steps.at(-1)!.metrics!.pass
    const passes = collect(bubbleSort, input).steps.at(-1)!.metrics!.pass
    expect(sweeps).toBeLessThan(passes)
  })

  it('stops after one sweep on sorted input', () => {
    expect(run([1, 2, 3, 4]).steps.at(-1)?.metrics).toEqual({ pass: 1, comparisons: 3, swaps: 0 })
  })

  it('keeps each value tied to its id so bars can slide', () => {
    const input = [23, 9, 23, 41, 9, 32]
    for (const { state } of run(input).steps) {
      state.ids!.forEach((id, k) => expect(state.values[k]).toBe(input[id]))
    }
  })

  it('points every step at a real pseudocode line', () => {
    for (const step of run([9, 4, 7, 1, 8]).steps) {
      if (step.line !== null) expect(step.line).toBeLessThan(cocktailSort.meta.pseudocode.length)
    }
  })
})
