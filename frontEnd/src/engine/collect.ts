import type { Emit, Step, Trace } from './types.ts'

/** Hard cap on recorded steps, so a large input can't freeze the tab or exhaust memory. */
export const MAX_STEPS = 5000

class StepLimitReached extends Error {}

/**
 * Runs an algorithm and records every emitted step. Steps past `maxSteps` stop the run
 * and mark the trace as truncated. Modules must emit copies of their state (snapshots),
 * because the player keeps every step.
 */
export function collect<I, S, R>(
  module: { run(input: I, emit: Emit<S>): R },
  input: I,
  maxSteps = MAX_STEPS,
): Trace<S, R | null> {
  const steps: Step<S>[] = []
  const emit: Emit<S> = (step) => {
    if (steps.length >= maxSteps) throw new StepLimitReached()
    steps.push(step)
  }
  try {
    const result = module.run(input, emit)
    return { steps, result, truncated: false }
  } catch (err) {
    if (err instanceof StepLimitReached) return { steps, result: null, truncated: true }
    throw err
  }
}
