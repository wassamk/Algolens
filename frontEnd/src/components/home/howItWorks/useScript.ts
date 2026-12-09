import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

/*
 * Plays a scripted little scene for the "How it works" illustrations: a list of beats, each
 * waiting a while, optionally moving the fake cursor to an element (by its data-target name),
 * clicking, and changing the scene's state. Loops forever while the scene is on screen; with
 * reduced motion it shows the beat named by `still` and never moves.
 */

export type Beat<S> = {
  /** How long this beat lasts before the next one, in ms. */
  wait: number
  /** data-target of the element the cursor moves to (its centre). */
  to?: string
  /** Show a click ripple at the cursor at the start of this beat. */
  click?: boolean
  /** State changes made at the start of this beat. */
  set?: Partial<S>
}

export type Point = { x: number; y: number }

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

export function useScript<S extends object>(beats: Beat<S>[], initial: S, still = beats.length - 1) {
  const [reduced] = useState(prefersReducedMotion)
  const [index, setIndex] = useState(reduced ? still : 0)
  const [onScreen, setOnScreen] = useState(false)
  const [cursor, setCursor] = useState<Point | null>(null)
  const scene = useRef<HTMLDivElement>(null)

  // Only play while visible.
  useEffect(() => {
    const el = scene.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { threshold: 0.3 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (reduced || !onScreen) return
    const timer = window.setTimeout(() => setIndex((i) => (i + 1) % beats.length), beats[index].wait)
    return () => window.clearTimeout(timer)
  }, [index, onScreen, reduced, beats])

  // The scene's state is every `set` up to and including this beat, applied in order.
  const state = useMemo(() => beats.slice(0, index + 1).reduce<S>((s, b) => ({ ...s, ...b.set }), initial), [beats, index, initial])

  // The cursor goes to the last target named so far. Measured after render, so a target the
  // same beat brings in (a list that just appeared) is already there.
  const target = useMemo(() => beats.slice(0, index + 1).reduce<string | undefined>((t, b) => b.to ?? t, undefined), [beats, index])
  useLayoutEffect(() => {
    const root = scene.current
    const el = target ? root?.querySelector<HTMLElement>(`[data-target="${target}"]`) : null
    if (!root || !el) return
    const r = root.getBoundingClientRect()
    const e = el.getBoundingClientRect()
    setCursor({ x: e.left - r.left + e.width / 2, y: e.top - r.top + e.height / 2 })
  }, [target, state])

  return {
    scene,
    state,
    // Hidden with reduced motion: a frozen pointer would only look like a real one.
    cursor: reduced ? null : cursor,
    /** Changes on each click beat, to restart the ripple animation; null when this beat has no click. */
    click: !reduced && beats[index].click ? index : null,
  }
}
