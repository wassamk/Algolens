import { useEffect, useRef, useState } from 'react'
import { collect } from '../../engine/collect'
import { bubbleSort } from '../../engine/courses/dsa/bubbleSort'
import { BarsView } from '../../visualizer/views/BarsView'

/*
 * Decorative background of the hero: the real bubble sort module replayed through the real
 * bars view, slightly blurred and faded, looping over random inputs. Purely visual
 * (aria-hidden, no pointer events). It pauses while the hero is off screen, and with
 * reduced motion it shows one still frame. Imported directly (not through the registry)
 * because it is above the fold.
 */

const BARS = 16
/** Time per step, and the rest on the sorted result before a new input starts. */
const STEP_MS = 300
const REST_MS = 2200

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

const newRun = () => collect(bubbleSort, bubbleSort.randomInput(BARS))

export function HeroBackdrop() {
  const [reduced] = useState(prefersReducedMotion)
  const [run, setRun] = useState(newRun)
  const [at, setAt] = useState(0)
  const [onScreen, setOnScreen] = useState(true)
  const box = useRef<HTMLDivElement>(null)

  // Stop animating while the hero is scrolled away.
  useEffect(() => {
    const el = box.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting))
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // One step at a time; after the last one, rest, then start over on a new random input.
  // Bars keep their ids across runs, so they glide to the new values instead of jumping.
  useEffect(() => {
    if (reduced || !onScreen) return
    const last = at >= run.steps.length - 1
    const timer = window.setTimeout(
      () => {
        if (!last) return setAt((a) => a + 1)
        setRun(newRun())
        setAt(0)
      },
      last ? REST_MS : STEP_MS,
    )
    return () => window.clearTimeout(timer)
  }, [at, run, reduced, onScreen])

  const step = run.steps[Math.min(at, run.steps.length - 1)]

  return (
    <div ref={box} aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-x-0 bottom-0 h-[88%] opacity-40 blur-[3px] [mask-image:linear-gradient(to_top,black_45%,transparent)]">
        <div className="container-page h-full">
          <BarsView state={step.state} marks={step.marks} className="h-full" moveMs={STEP_MS * 0.8} />
        </div>
      </div>
      {/* A soft pool of page colour behind the heading keeps it readable over the bars. */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_55%_45%_at_50%_50%,var(--color-base-100)_20%,transparent_100%)]" />
    </div>
  )
}
