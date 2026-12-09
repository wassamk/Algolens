import { ChevronRight, Pause, Play, PlayCircle, SkipBack, SkipForward } from 'lucide-react'
import type { ReactNode, RefObject } from 'react'
import { collect } from '../../../engine/collect'
import { bubbleSort } from '../../../engine/courses/dsa/bubbleSort'
import { BarsView } from '../../../visualizer/views/BarsView'
import { useScript, type Beat, type Point } from './useScript'

/*
 * Three small animated mock screens for the "How it works" steps: picking an algorithm,
 * setting the input, and stepping through the run. Each is a scripted scene (see useScript)
 * with a fake cursor that moves and clicks. They are decorative: the step's text says the
 * same thing, so the whole scene is aria-hidden and takes no pointer events.
 */

/* ---------- Shared pieces ---------- */

function Scene({ scene, cursor, click, children }: { scene: RefObject<HTMLDivElement | null>; cursor: Point | null; click: number | null; children: ReactNode }) {
  return (
    <div
      ref={scene}
      aria-hidden="true"
      className="pointer-events-none relative aspect-[4/3] overflow-hidden rounded-box border border-hairline bg-base-200 p-4 text-[0.75rem] leading-tight select-none"
    >
      {children}
      {/* Where the cursor rests between actions. */}
      <span data-target="idle" className="absolute right-[12%] bottom-[14%] size-px" />
      {cursor && (
        <div
          className="absolute top-0 left-0 z-10 transition-transform duration-700 ease-in-out-quart"
          style={{ transform: `translate(${cursor.x}px, ${cursor.y}px)` }}
        >
          {click !== null && (
            <span key={click} className="animate-click-ring absolute top-0 left-0 size-8 rounded-full border-2 border-primary" />
          )}
          <svg width="18" height="18" viewBox="0 0 18 18" className="-translate-x-px -translate-y-px drop-shadow">
            <path d="M1 1l6.5 15 2.2-6.3L16 7.5z" className="fill-base-content stroke-base-100" strokeWidth="1.2" strokeLinejoin="round" />
          </svg>
        </div>
      )}
    </div>
  )
}

const chip = (on: boolean) =>
  `rounded-full border px-2.5 py-1 transition-colors duration-300 ${on ? 'border-base-content bg-base-content text-base-100' : 'border-hairline-strong bg-base-100'}`

/* ---------- 1. Pick an algorithm ---------- */

type PickState = { course: string | null; topic: string | null; algo: string | null }
const PICK_START: PickState = { course: null, topic: null, algo: null }
const PICK_BEATS: Beat<PickState>[] = [
  { wait: 900, to: 'idle', set: PICK_START },
  { wait: 750, to: 'course-DSA' },
  { wait: 900, click: true, set: { course: 'DSA' } },
  { wait: 750, to: 'topic-Sorting' },
  { wait: 900, click: true, set: { topic: 'Sorting' } },
  { wait: 750, to: 'algo-Bubble sort' },
  { wait: 2200, click: true, set: { algo: 'Bubble sort' } },
]

export function PickScene() {
  const { scene, state, cursor, click } = useScript(PICK_BEATS, PICK_START)
  return (
    <Scene scene={scene} cursor={cursor} click={click}>
      <p className="mb-2 font-medium text-muted">Courses</p>
      <div className="flex flex-wrap gap-1.5">
        {['DSA', 'DAA', 'OS', 'DBMS'].map((c) => (
          <span key={c} data-target={`course-${c}`} className={chip(state.course === c)}>
            {c}
          </span>
        ))}
      </div>
      {state.course && (
        <div className="animate-rise-in mt-3">
          <p className="mb-2 font-medium text-muted">Topics</p>
          <div className="flex flex-wrap gap-1.5">
            {['Sorting', 'Searching', 'Trees'].map((t) => (
              <span key={t} data-target={`topic-${t}`} className={chip(state.topic === t)}>
                {t}
              </span>
            ))}
          </div>
        </div>
      )}
      {state.topic && (
        <ul className="animate-rise-in mt-3 overflow-hidden rounded-field border border-hairline bg-base-100">
          {['Bubble sort', 'Cocktail sort', 'Counting sort'].map((a) => (
            <li
              key={a}
              data-target={`algo-${a}`}
              className={`flex items-center justify-between border-b border-hairline px-2.5 py-1.5 transition-colors duration-300 last:border-0 ${
                state.algo === a ? 'bg-base-300 font-medium' : ''
              }`}
            >
              {a}
              <span className="inline-flex items-center gap-1 text-secondary">
                <PlayCircle className="size-3" /> Open
              </span>
            </li>
          ))}
        </ul>
      )}
    </Scene>
  )
}

/* ---------- 2. Set the input ---------- */

type InputState = { preset: string | null; text: string; focused: boolean; values: number[] }
const RANDOM = [34, 12, 52, 8, 41]
const REVERSED = [64, 55, 47, 38, 29]
const TYPED = '7, 3, 9, 1, 5'
const INPUT_START: InputState = { preset: 'Random', text: RANDOM.join(', '), focused: false, values: RANDOM }
const INPUT_BEATS: Beat<InputState>[] = [
  { wait: 900, to: 'idle', set: INPUT_START },
  { wait: 750, to: 'preset-Reversed' },
  { wait: 1100, click: true, set: { preset: 'Reversed', text: REVERSED.join(', '), values: REVERSED } },
  { wait: 750, to: 'field' },
  { wait: 450, click: true, set: { preset: null, text: '', focused: true } },
  // Typing, one character per beat.
  ...[...TYPED].map((_, i) => ({ wait: 110, set: { text: TYPED.slice(0, i + 1) } })),
  { wait: 750, to: 'run' },
  { wait: 2200, click: true, set: { focused: false, values: TYPED.split(', ').map(Number) } },
]

export function InputScene() {
  const { scene, state, cursor, click } = useScript(INPUT_BEATS, INPUT_START)
  const max = Math.max(...state.values)
  return (
    <Scene scene={scene} cursor={cursor} click={click}>
      <p className="mb-2 font-medium text-muted">Examples</p>
      <div className="flex flex-wrap gap-1.5">
        {['Random', 'Reversed', 'Sorted'].map((p) => (
          <span key={p} data-target={`preset-${p}`} className={chip(state.preset === p)}>
            {p}
          </span>
        ))}
      </div>
      <p className="mt-3 mb-2 font-medium text-muted">Your values</p>
      <div className="flex gap-1.5">
        <span
          data-target="field"
          className={`flex min-w-0 flex-1 items-center rounded-field border bg-base-100 px-2.5 py-1.5 font-mono transition-colors ${
            state.focused ? 'border-primary' : 'border-hairline-strong'
          }`}
        >
          {state.text}
          {state.focused && <span className="motion-safe:animate-blink ml-px inline-block h-3.5 w-px bg-base-content" />}
        </span>
        <span data-target="run" className="inline-flex items-center gap-1 rounded-field bg-base-content px-2.5 py-1.5 font-medium text-base-100">
          Run <ChevronRight className="size-3" />
        </span>
      </div>
      <div className="mt-4 flex h-[28%] items-end gap-1.5">
        {state.values.map((v, i) => (
          <span
            key={i}
            className="flex-1 rounded-t-sm bg-viz-idle/45 transition-[height] duration-500 ease-out-quart"
            style={{ height: `${(v / max) * 100}%` }}
          />
        ))}
      </div>
    </Scene>
  )
}

/* ---------- 3. Step through it ---------- */

// The real bubble sort trace, so the bars and the highlighted pseudocode line agree.
const TRACE = collect(bubbleSort, [5, 3, 8, 1, 9])
const PSEUDOCODE = bubbleSort.meta.pseudocode
type StepState = { at: number; playing: boolean }
const STEP_START: StepState = { at: 0, playing: false }
const PLAYED = 8
const STEP_BEATS: Beat<StepState>[] = [
  { wait: 900, to: 'idle', set: STEP_START },
  { wait: 750, to: 'play' },
  { wait: 450, click: true, set: { playing: true } },
  // Playing: one step per beat.
  ...Array.from({ length: PLAYED }, (_, k) => ({ wait: 550, set: { at: k + 1 } })),
  { wait: 900, click: true, set: { playing: false } },
  { wait: 650, to: 'next' },
  { wait: 800, click: true, set: { at: PLAYED + 1 } },
  { wait: 800, click: true, set: { at: PLAYED + 2 } },
  { wait: 2000, click: true, set: { at: PLAYED + 3 } },
]

export function StepScene() {
  const { scene, state, cursor, click } = useScript(STEP_BEATS, STEP_START)
  const step = TRACE.steps[Math.min(state.at, TRACE.steps.length - 1)]
  return (
    <Scene scene={scene} cursor={cursor} click={click}>
      <div className="grid h-[78%] grid-cols-[1fr_auto] gap-3">
        <BarsView state={step.state} marks={step.marks} className="h-full" moveMs={350} />
        <ol className="flex flex-col justify-center font-mono text-[0.6rem] leading-snug whitespace-pre">
          {PSEUDOCODE.map((line, i) => (
            <li key={i} className={`rounded-sm px-1 transition-colors duration-200 ${i === step.line ? 'bg-primary/20 text-base-content' : 'text-subtle'}`}>
              {line}
            </li>
          ))}
        </ol>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <span className="grid size-6 place-items-center rounded-full border border-hairline-strong bg-base-100">
          <SkipBack className="size-3" />
        </span>
        <span data-target="play" className="grid size-7 place-items-center rounded-full bg-base-content text-base-100">
          {state.playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
        </span>
        <span data-target="next" className="grid size-6 place-items-center rounded-full border border-hairline-strong bg-base-100">
          <SkipForward className="size-3" />
        </span>
        <span className="h-1 flex-1 overflow-hidden rounded-full bg-hairline-strong">
          <span
            className="block h-full rounded-full bg-base-content transition-[width] duration-300"
            style={{ width: `${(state.at / (TRACE.steps.length - 1)) * 100}%` }}
          />
        </span>
      </div>
    </Scene>
  )
}
