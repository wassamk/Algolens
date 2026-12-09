import { describe, expect, it } from 'vitest'
import { collect } from '../../collect'
import { countingSort } from './countingSort'

const run = (input: number[]) => collect(countingSort, input)
const row = (step: { state: { rows: { id: string; cells: (number | null)[] }[] } }, id: string) =>
  step.state.rows.find((r) => r.id === id)!.cells

describe('counting sort module', () => {
  it.each(countingSort.presets.map((p) => [p.label, p.input] as const))('sorts the "%s" example', (_label, input) => {
    const trace = run(input)
    expect(trace.result).toEqual([...input].sort((a, b) => a - b))
    expect(trace.truncated).toBe(false)
    expect(row(trace.steps.at(-1)!, 'output')).toEqual([...input].sort((a, b) => a - b))
  })

  it('sorts random inputs', () => {
    for (let k = 0; k < 30; k++) {
      const input = countingSort.randomInput(2 + (k % 11))
      expect(run(input).result).toEqual([...input].sort((a, b) => a - b))
    }
  })

  it('counts each value, then turns counts into positions', () => {
    const steps = run([2, 0, 2, 1]).steps
    const counted = steps.filter((s) => s.line === 3).at(-1)!
    expect(row(counted, 'count')).toEqual([1, 1, 2])
    const prefixed = steps.filter((s) => s.line === 5).at(-1)!
    expect(row(prefixed, 'count')).toEqual([1, 2, 4])
  })

  it('places values from the right, so equal values keep their order (stable)', () => {
    const steps = run([3, 1, 3]).steps
    const writes = steps.filter((s) => s.line === 8)
    // The last 3 in the input (index 2) is placed first, into the last position.
    expect(writes[0].note).toContain('B[2]')
    expect(row(writes[0], 'output')).toEqual([null, null, 3])
  })

  it('validates custom input', () => {
    expect(countingSort.parseInput('3 0, 9')).toEqual({ ok: true, input: [3, 0, 9] })
    expect(countingSort.parseInput('3, 10')).toMatchObject({ ok: false })
    expect(countingSort.parseInput('3, -1')).toMatchObject({ ok: false })
    expect(countingSort.parseInput('3')).toMatchObject({ ok: false })
  })

  it('points every step at a real pseudocode line', () => {
    for (const step of run([4, 1, 3, 4, 2, 0]).steps) {
      if (step.line !== null) expect(step.line).toBeLessThan(countingSort.meta.pseudocode.length)
    }
  })
})
