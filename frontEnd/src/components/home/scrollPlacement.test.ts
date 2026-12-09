import { describe, expect, it } from 'vitest'
import { placementDelta } from './scrollPlacement'

// An 900 px tall viewport.
describe('placementDelta', () => {
  it('puts the topics at the top of the lower third', () => {
    // Topics at 700 must move to 600 (two thirds of 900).
    expect(placementDelta(700, 2 / 3, 0, 900)).toBe(100)
  })

  it('scrolls back up when the point is already above its place', () => {
    expect(placementDelta(450, 2 / 3, 0, 900)).toBe(-150)
  })

  it('puts the topics near the middle of the top third', () => {
    expect(placementDelta(600, 1 / 6, 0, 900)).toBe(450)
  })

  it('centres within the band below the sticky header', () => {
    // Band 64..900 has its middle at 482.
    expect(placementDelta(1000, 0.5, 64, 900)).toBe(518)
  })
})
