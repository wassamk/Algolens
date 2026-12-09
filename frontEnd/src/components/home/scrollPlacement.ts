/*
 * Scrolls that put a point of the page at a set height on screen, used by the course explorer:
 * the carousel in the middle, the topics at the top of the lower third, then near the middle
 * of the top third once a topic is picked.
 */

/** Scroll distance that moves viewport coordinate `y` to `fraction` of the way down the band from `top` to `bottom`. */
export function placementDelta(y: number, fraction: number, top: number, bottom: number) {
  return y - (top + fraction * (bottom - top))
}

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

/**
 * Scrolls the window so viewport coordinate `y` (usually a point of `el`) lands `fraction` of the way
 * down the screen. With `belowHeader`, the band starts under the sticky header instead of at 0.
 * Does nothing for an element without layout (hidden, or jsdom in tests).
 */
export function scrollPointTo(el: HTMLElement, y: number, fraction: number, { belowHeader = false } = {}) {
  if (el.offsetHeight === 0) return
  const top = belowHeader ? (document.querySelector('header')?.getBoundingClientRect().bottom ?? 0) : 0
  const delta = placementDelta(y, fraction, top, window.innerHeight)
  if (Math.abs(delta) < 1) return
  window.scrollBy({ top: delta, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
}
