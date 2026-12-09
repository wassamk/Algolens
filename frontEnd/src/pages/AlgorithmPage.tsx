import { ChevronRight, Lock, Shuffle } from 'lucide-react'
import { useEffect, useMemo, useState, type SubmitEvent } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { ApiError } from '../lib/api'
import { getAlgorithmAccess } from '../lib/catalogue'
import { collect } from '../engine/collect'
import { loadModule, type RegisteredModule } from '../engine/registry'
import type { Difficulty } from '../engine/types'
import { useAuthStatus, useCurrentUser, type AuthStatus } from '../stores/authStore'
import { AlgorithmPlayer } from '../visualizer/AlgorithmPlayer'
import { SPEEDS } from '../visualizer/usePlayer'
import { NotFoundPage } from './NotFoundPage'

/*
 * /algorithms/:slug — the algorithm page, top to bottom:
 *   1. title block: breadcrumb, name, one-line summary, quick facts
 *   2. visualiser window: input bar, then the player (canvas, controls, pseudocode, explanation)
 *   3. description: what the algorithm is, how it works step by step, complexity and properties
 * Content comes from the engine module's meta (the single source of truth, see engine/types.ts).
 *
 * Access (CAT-9, BR-2): the title block is public, like the catalogue. The visualiser and
 * the description are shown only once GET /algorithms/:slug says the visitor may open it;
 * a guest opening an account-only algorithm sees a "log in" panel instead. If the session
 * ends while the page is open (for example a logout in another tab), the check runs again
 * as a guest and the algorithm is hidden.
 */

const difficultyLabel: Record<Difficulty, string> = {
  BEGINNER: 'Beginner',
  INTERMEDIATE: 'Intermediate',
  ADVANCED: 'Advanced',
}

export function AlgorithmPage() {
  const { slug = '' } = useParams()
  // Keyed by slug, so moving between algorithms starts with fresh state.
  return <AlgorithmLoader key={slug} slug={slug} />
}

function AlgorithmLoader({ slug }: { slug: string }) {
  const [module, setModule] = useState<RegisteredModule | null | undefined>(undefined)

  useEffect(() => {
    let live = true
    void loadModule(slug).then((m) => live && setModule(m))
    return () => {
      live = false
    }
  }, [slug])

  useEffect(() => {
    if (module) document.title = `${module.meta.name} · AlgoLens`
  }, [module])

  if (module === undefined) return <PageSkeleton />
  if (module === null) return <NotFoundPage title="We don't have that algorithm yet" />
  return <AlgorithmView module={module} />
}

type Access = { state: 'checking' } | { state: 'open'; customInput: boolean } | { state: 'locked' }

const CHECKING: Access = { state: 'checking' }

/** Where the page stands for this visitor; re-checked whenever the sign-in status changes. */
function decideAccess(status: AuthStatus, guestAccess: boolean, result: { ok: true; customInput: boolean } | { ok: false; error: ApiError }): Access {
  if (result.ok) return { state: 'open', customInput: result.customInput }
  const { error } = result
  if (error.code === 'ACCOUNT_REQUIRED') return { state: 'locked' }
  // The session ended mid-request: the client is signing out, and the check re-runs as a guest.
  if (error.status === 401) return CHECKING
  // The catalogue API doesn't list it yet (404, database not seeded) or is unreachable:
  // fall back on the module's own guest_access, so account-only algorithms stay closed.
  if (status === 'authenticated') return { state: 'open', customInput: true }
  return guestAccess ? { state: 'open', customInput: false } : { state: 'locked' }
}

function useAlgorithmAccess(slug: string, guestAccess: boolean): Access {
  const status = useAuthStatus()
  // A result only counts for the slug and status it was fetched for, so content opened as a
  // signed-in user never stays on screen after the status turns to guest.
  const key = `${slug}|${status}`
  const [result, setResult] = useState<{ key: string; access: Access } | null>(null)

  useEffect(() => {
    if (status === 'unknown') return
    const controller = new AbortController()
    const settle = (r: Parameters<typeof decideAccess>[2]) => {
      if (!controller.signal.aborted) setResult({ key, access: decideAccess(status, guestAccess, r) })
    }
    getAlgorithmAccess(slug, { signal: controller.signal }).then(
      (access) => settle({ ok: true, customInput: access.custom_input }),
      (err: unknown) => settle({ ok: false, error: err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN', String(err)) }),
    )
    return () => controller.abort()
  }, [key, slug, status, guestAccess])

  return result?.key === key ? result.access : CHECKING
}

function AlgorithmView({ module }: { module: RegisteredModule }) {
  const { meta } = module
  const access = useAlgorithmAccess(meta.slug, meta.guestAccess)
  return (
    <main id="main">
      {/* 1. Title */}
      <section className="pt-8 pb-6 sm:pt-12">
        <div className="container-page">
          <nav aria-label="Breadcrumb">
            <ol className="flex flex-wrap items-center gap-1 text-small text-muted">
              <li>
                <Link to="/" className="link-inline">Home</Link>
              </li>
              <li className="flex items-center gap-1">
                <ChevronRight className="size-3.5 text-subtle" aria-hidden="true" />
                <a href={`/#${meta.course}`} className="link-inline">{meta.courseName}</a>
              </li>
              <li className="flex items-center gap-1" aria-current="page">
                <ChevronRight className="size-3.5 text-subtle" aria-hidden="true" />
                {meta.name}
              </li>
            </ol>
          </nav>

          <p className="eyebrow mt-6">{meta.topic}</p>
          <h1 className="mt-2">{meta.name}</h1>
          <p className="lead measure mt-4">{meta.summary}</p>

          <ul className="cluster mt-6 [--cluster-gap:0.5rem]" aria-label="Quick facts">
            <li className="badge badge-outline">{difficultyLabel[meta.difficulty]}</li>
            <li className="badge badge-outline">Average time <span className="font-mono">{meta.complexity.average}</span></li>
            <li className="badge badge-outline">Space <span className="font-mono">{meta.complexity.space}</span></li>
          </ul>
        </div>
      </section>

      {access.state === 'checking' && <AccessChecking />}
      {access.state === 'locked' && <LockedPanel name={meta.name} />}
      {access.state === 'open' && <AlgorithmBody module={module} customInput={access.customInput} />}
    </main>
  )
}

/** Everything that needs access: the visualiser and the description. */
function AlgorithmBody({ module, customInput }: { module: RegisteredModule; customInput: boolean }) {
  const { meta } = module
  return (
    <>
      {/* 2. Visualiser window */}
      <section aria-labelledby="visualiser-title" className="pb-(--space-section-sm)">
        <div className="container-page">
          <Visualiser module={module} customInput={customInput} />
        </div>
      </section>

      {/* 3. Description */}
      <section aria-labelledby="about-title" className="section section-tint">
        <div className="container-page grid gap-12 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0">
            <div className="flow measure-wide [--flow-space:1rem]">
              <h2 id="about-title">About {meta.name.toLowerCase()}</h2>
              {meta.description.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>

            <h2 className="mt-14">How it works</h2>
            <ol className="mt-6 grid gap-5 measure-wide">
              {meta.howItWorks.map((s, i) => (
                <li key={s.title} className="flex gap-4">
                  <span
                    className="grid size-8 shrink-0 place-items-center rounded-full bg-neutral text-small font-semibold text-neutral-content tabular-nums"
                    aria-hidden="true"
                  >
                    {i + 1}
                  </span>
                  <div className="pt-1">
                    <h3 className="font-sans text-body font-semibold">{s.title}</h3>
                    <p className="mt-1 text-muted">{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <aside className="grid content-start gap-4" aria-label="Complexity and properties">
            <div className="surface p-5">
              <h2 className="font-sans text-body font-semibold">Complexity</h2>
              <table className="mt-3 w-full text-small">
                <tbody className="stack-divided">
                  {(
                    [
                      ['Best time', meta.complexity.best],
                      ['Average time', meta.complexity.average],
                      ['Worst time', meta.complexity.worst],
                      ['Extra space', meta.complexity.space],
                    ] as const
                  ).map(([label, value]) => (
                    <tr key={label}>
                      <th scope="row" className="py-2 text-left font-normal text-muted">{label}</th>
                      <td className="py-2 text-right font-mono">{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="surface p-5">
              <h2 className="font-sans text-body font-semibold">Properties</h2>
              <dl className="mt-3 grid gap-4">
                {meta.properties.map((p) => (
                  <div key={p.label}>
                    <div className="flex items-baseline justify-between gap-4 text-small">
                      <dt className="font-medium">{p.label}</dt>
                      <dd className="text-muted">{p.value}</dd>
                    </div>
                    <p className="mt-1 text-caption text-muted">{p.hint}</p>
                  </div>
                ))}
              </dl>
            </div>
          </aside>
        </div>
      </section>
    </>
  )
}

function AccessChecking() {
  return (
    <section className="pb-(--space-section-sm)" aria-busy="true">
      <div className="container-page">
        <span className="sr-only" role="status">Checking access</span>
        <div className="skeleton h-[28rem] w-full rounded-frame" />
      </div>
    </section>
  )
}

/** Shown to guests instead of an account-only algorithm (CAT-9). */
function LockedPanel({ name }: { name: string }) {
  const { pathname } = useLocation()
  const next = `?next=${encodeURIComponent(pathname)}`
  return (
    <section aria-labelledby="locked-title" className="pb-(--space-section-sm)">
      <div className="container-page">
        <div className="frame flex flex-col items-center gap-4 px-6 py-14 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-base-200" aria-hidden="true">
            <Lock className="size-5" />
          </span>
          <h2 id="locked-title" className="text-h3">Log in to open {name.toLowerCase()}</h2>
          <p className="measure text-muted">
            This algorithm is part of the full library for AlgoLens accounts. Log in to watch it step by step and try your own input.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Link to={`/login${next}`} className="btn btn-neutral">Log in</Link>
            <Link to={`/signup${next}`} className="btn btn-line">Create an account</Link>
          </div>
        </div>
      </div>
    </section>
  )
}

/** The window around the player: a title bar, the input bar, then the replay. */
function Visualiser({ module, customInput }: { module: RegisteredModule; customInput: boolean }) {
  const status = useAuthStatus()
  const user = useCurrentUser()
  const [run, setRun] = useState<{ input: unknown; preset: string | null; id: number }>({
    input: module.presets[0].input,
    preset: module.presets[0].id,
    id: 0,
  })
  const trace = useMemo(() => collect(module, run.input), [module, run])
  const speed = SPEEDS.find((s) => s === user?.animation_speed) ?? 1

  const choose = (input: unknown, preset: string | null) => setRun((r) => ({ input, preset, id: r.id + 1 }))

  return (
    <div className="frame p-0! sm:p-0!">
      {/* Title bar */}
      <div className="flex items-center gap-3 border-b border-hairline bg-base-100 px-4 py-2.5">
        <span className="flex gap-1.5" aria-hidden="true">
          <span className="size-2.5 rounded-full bg-viz-swap/70" />
          <span className="size-2.5 rounded-full bg-viz-compare/70" />
          <span className="size-2.5 rounded-full bg-viz-done/70" />
        </span>
        <h2 id="visualiser-title" className="font-sans text-small font-medium">
          Visualiser
        </h2>
        <p className="ml-auto hidden text-caption text-muted sm:block">
          <kbd className="kbd kbd-xs">Space</kbd> play · <kbd className="kbd kbd-xs">←</kbd>{' '}
          <kbd className="kbd kbd-xs">→</kbd> step
        </p>
      </div>

      {/* Input bar */}
      <div className="flex flex-col gap-3 border-b border-hairline px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-caption text-muted">Examples</span>
          {module.presets.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={run.preset === p.id}
              className={`btn btn-xs ${run.preset === p.id ? 'btn-neutral' : 'btn-line'}`}
              onClick={() => choose(p.input, p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>

        {customInput ? (
          <CustomInput module={module} onRun={(input) => choose(input, null)} />
        ) : (
          <p className="text-caption text-muted">
            {status === 'guest' && (
              <>
                <Link to="/login" className="link-inline text-base-content">Log in</Link> to try your own numbers.
              </>
            )}
          </p>
        )}
      </div>

      <div className="p-3 sm:p-6">
        <AlgorithmPlayer
          key={run.id}
          meta={module.meta}
          view={module.view}
          steps={trace.steps}
          truncated={trace.truncated}
          autoPlay={run.id > 0}
          initialSpeed={speed}
          keyboard
          caption={<InputCaption module={module} input={run.input} />}
          canvasClassName="h-56 sm:h-80"
        />
      </div>
    </div>
  )
}

/** "Input: 4, 9, 15 · Operation: Search · Value: 21", from whichever fields the module has. */
function InputCaption({ module, input }: { module: RegisteredModule; input: unknown }) {
  const choice = module.formatChoice?.(input)
  const choiceLabel = module.choiceField?.options.find((o) => o.id === choice)?.label
  const extra = module.formatExtra?.(input)
  return (
    <span className="text-muted">
      Input: <span className="font-mono">{module.formatInput(input)}</span>
      {module.choiceField && choiceLabel && (
        <>
          {' · '}
          {module.choiceField.label}: <span className="text-base-content">{choiceLabel}</span>
        </>
      )}
      {module.extraField && extra && (
        <>
          {' · '}
          {module.extraField.label}: <span className="font-mono text-base-content">{extra}</span>
        </>
      )}
    </span>
  )
}

/** Signed-in learners can type their own input (BR-2: guests run the examples only). */
function CustomInput({ module, onRun }: { module: RegisteredModule; onRun: (input: unknown) => void }) {
  const [text, setText] = useState('')
  const [extra, setExtra] = useState('')
  const { choiceField } = module
  const [choice, setChoice] = useState(choiceField?.options[0].id ?? '')
  const [error, setError] = useState<string | null>(null)
  const { min, max } = module.inputLimits
  // The chosen option can hide the extra field (for example a traversal needs no value).
  const extraField = choiceField?.options.find((o) => o.id === choice)?.needsExtra === false ? undefined : module.extraField

  const submit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    const parsed = module.parseInput(text, extraField ? extra : '', choice || undefined)
    if (!parsed.ok) return setError(parsed.error)
    setError(null)
    onRun(parsed.input)
  }

  const random = () => {
    const input = module.randomInput(8 + Math.floor(Math.random() * 5))
    setText(module.formatInput(input))
    if (module.formatExtra) setExtra(module.formatExtra(input))
    if (module.formatChoice) setChoice(module.formatChoice(input))
    setError(null)
    onRun(input)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-1 lg:items-end" noValidate>
      <div className="flex flex-wrap items-center gap-2">
        {choiceField && (
          <>
            <label className="sr-only" htmlFor="custom-choice">{choiceField.label}</label>
            <select
              id="custom-choice"
              className="select select-sm w-auto"
              value={choice}
              onChange={(e) => setChoice(e.target.value)}
            >
              {choiceField.options.map((o) => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </select>
          </>
        )}
        <label className="sr-only" htmlFor="custom-input">Your numbers</label>
        <input
          id="custom-input"
          className={`input input-sm w-full font-mono sm:w-64 ${error ? 'input-error' : ''}`}
          placeholder={`${min} to ${max} numbers, e.g. 5, 3, 8`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'custom-input-error' : undefined}
        />
        {extraField && (
          <>
            <label className="text-caption text-muted" htmlFor="custom-extra">{extraField.label}</label>
            <input
              id="custom-extra"
              inputMode="numeric"
              className={`input input-sm w-20 font-mono ${error ? 'input-error' : ''}`}
              placeholder={extraField.placeholder}
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'custom-input-error' : undefined}
            />
          </>
        )}
        <button type="submit" className="btn btn-sm btn-neutral">Run</button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={random}>
          <Shuffle className="size-4" aria-hidden="true" /> Random
        </button>
      </div>
      {error && (
        <p id="custom-input-error" className="text-caption text-error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}

function PageSkeleton() {
  return (
    <main id="main" className="container-page pt-12" aria-busy="true">
      <span className="sr-only">Loading algorithm</span>
      <div className="skeleton h-4 w-48" />
      <div className="skeleton mt-8 h-12 w-72" />
      <div className="skeleton mt-4 h-5 w-full max-w-xl" />
      <div className="skeleton mt-10 h-[28rem] w-full rounded-frame" />
    </main>
  )
}
