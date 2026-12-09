import { Pause, Play, SkipBack, SkipForward, Undo2 } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import type { AlgorithmMeta, Step, ViewKind } from '../engine/types'
import { markColor } from './marks'
import { SPEEDS, usePlayer, type Speed } from './usePlayer'
import { ViewCanvas } from './views/ViewCanvas'

type Props = {
  meta: AlgorithmMeta
  /** Which view draws the steps; the module's `view`. */
  view: ViewKind
  /** Steps whose state matches `view` (see engine/views.ts). */
  steps: Step<unknown>[]
  truncated?: boolean
  autoPlay?: boolean
  initialSpeed?: Speed
  /** Listen for Space, arrow keys, Home and End on the page. Turn on for one player per page only. */
  keyboard?: boolean
  /** Shown above the bars, for example the algorithm name on the homepage demo. */
  caption?: ReactNode
  /** Size classes for the drawing area, for example 'h-56 sm:h-80'. */
  canvasClassName?: string
}

const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))

/** Columns for the counters: all in one row up to three, otherwise balanced rows of at most three. */
const metricColumns = (count: number) => (count <= 3 ? Math.max(1, count) : Math.ceil(count / Math.ceil(count / 3)))

/**
 * Replays a trace: canvas, step scrubber and controls on the left; pseudocode with the
 * running line highlighted, the explanation and live counters on the right.
 * Give it a new `key` whenever `steps` changes so playback restarts from step 1.
 */
export function AlgorithmPlayer({
  meta,
  view,
  steps,
  truncated = false,
  autoPlay = false,
  initialSpeed = 1,
  keyboard = false,
  caption,
  canvasClassName,
}: Props) {
  const player = usePlayer(steps.length, { autoPlay, initialSpeed })
  const { index, last, atEnd, isPlaying, speed, setSpeed, go, stepBy, toggle } = player
  const step = steps[index]

  useEffect(() => {
    if (!keyboard) return
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || isTyping(e.target)) return
      const actions: Record<string, () => void> = {
        ' ': toggle,
        ArrowLeft: () => stepBy(-1),
        ArrowRight: () => stepBy(1),
        Home: () => go(0),
        End: () => go(last),
      }
      const action = actions[e.key]
      // Space on a focused button already clicks it; don't toggle twice.
      if (!action || (e.key === ' ' && e.target instanceof HTMLButtonElement)) return
      e.preventDefault()
      action()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [keyboard, toggle, go, stepBy, last])

  if (!step) return null

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      {/* Canvas and controls */}
      <div className="surface flex min-w-0 flex-col p-4 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <div className="text-small font-medium">{caption}</div>
          <p className="text-caption text-muted tabular-nums">
            Step {index + 1} of {steps.length}
          </p>
        </div>

        <ViewCanvas
          view={view}
          step={step}
          // Finish the slide well before the next step starts (steps are 700 ms apart at 1×).
          moveMs={Math.round(Math.min(1000, 600 / speed))}
          className={`mt-6 ${canvasClassName ?? 'h-48 sm:h-64'}`}
        />

        {truncated && (
          <p className="mt-4 text-caption text-warning">
            This input produces too many steps, so the replay stops at step {steps.length}. Try a shorter input.
          </p>
        )}

        <input
          type="range"
          min={0}
          max={last}
          value={index}
          onChange={(e) => go(Number(e.target.value))}
          className="range range-xs range-neutral mt-6 w-full"
          aria-label="Step"
          aria-valuetext={`Step ${index + 1} of ${steps.length}`}
        />

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="join">
            <button type="button" className="btn btn-sm btn-line join-item btn-square" onClick={() => stepBy(-1)}
              disabled={index === 0} aria-label="Previous step">
              <SkipBack className="size-4" aria-hidden="true" />
            </button>
            <button type="button" className="btn btn-sm btn-neutral join-item min-w-24" onClick={toggle}>
              {isPlaying ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
              {isPlaying ? 'Pause' : atEnd ? 'Replay' : 'Play'}
            </button>
            <button type="button" className="btn btn-sm btn-line join-item btn-square" onClick={() => stepBy(1)}
              disabled={atEnd} aria-label="Next step">
              <SkipForward className="size-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => go(0)} disabled={index === 0}>
              <Undo2 className="size-4" aria-hidden="true" /> Restart
            </button>
            <label className="flex items-center gap-2 text-caption text-muted">
              Speed
              <select
                className="select select-sm w-20"
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value) as Speed)}
              >
                {SPEEDS.map((s) => (
                  <option key={s} value={s}>
                    {s}×
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </div>

      {/* Pseudocode, explanation and counters */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 lg:grid-rows-[auto_1fr]">
        <div className="surface p-4">
          <p className="eyebrow mb-3">Pseudocode</p>
          <ol className="overflow-x-auto font-mono text-caption leading-relaxed">
            {meta.pseudocode.map((line, i) => (
              <li
                key={i}
                aria-current={i === step.line ? 'step' : undefined}
                className={`rounded-sm border-l-2 px-2 py-0.5 whitespace-pre transition-colors ${
                  i === step.line ? 'border-primary bg-primary/10 text-base-content' : 'border-transparent text-muted'
                }`}
              >
                {line}
              </li>
            ))}
          </ol>
        </div>

        <div className="surface flex flex-col p-4">
          <p className="eyebrow mb-2">What's happening</p>
          <p className="min-h-[3lh] text-small" aria-live={isPlaying ? 'off' : 'polite'}>
            {step.note}
          </p>
          <dl
            className="mt-auto grid gap-3 border-t border-hairline pt-3"
            // Up to three counters share one row; more wrap into rows of at most three (four become 2 × 2),
            // so long labels such as "Comparisons" never run into their neighbour.
            style={{ gridTemplateColumns: `repeat(${metricColumns(meta.metrics.length)}, minmax(0, 1fr))` }}
          >
            {meta.metrics.map((m) => (
              <div key={m.key}>
                <dt className="text-caption text-muted">{m.label}</dt>
                <dd className="font-serif text-h4 tabular-nums">{step.metrics?.[m.key] ?? 0}</dd>
              </div>
            ))}
          </dl>
          <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-caption text-muted">
            {meta.legend.map((l) => (
              <li key={l.mark} className="flex items-center gap-1.5">
                <span className={`size-2 rounded-full ${markColor[l.mark] ?? markColor.active}`} aria-hidden="true" />
                {l.label}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
