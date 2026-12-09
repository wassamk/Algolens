/*
 * Engine contract. An algorithm module is plain TypeScript with no React: it runs on an
 * input and emits a list of steps (a Trace) that the player replays. Keep this folder free
 * of DOM and React imports, and keep to erasable syntax with explicit `.ts` imports, so
 * Node can import module metadata too (for the catalogue seed script).
 */

/** One frame of the replay. */
export type Step<S> = {
  /** A snapshot of the algorithm's state at this moment (never mutated afterwards). */
  state: S
  /** The pseudocode line that is running, counted from 0, or null for none. */
  line: number | null
  /** One plain sentence explaining what just happened. */
  note: string
  /** Named groups of highlighted positions, for example { compare: [2, 3] }. */
  marks?: Record<string, number[]>
  /** Running counters shown beside the canvas, for example { comparisons: 4 }. */
  metrics?: Record<string, number>
}

export type Trace<S, R> = {
  steps: Step<S>[]
  result: R
  /** True when the step cap was hit, so the replay stops before the algorithm finished. */
  truncated: boolean
}

export type Emit<S> = (step: Step<S>) => void

/**
 * How the player draws the state (shapes in views.ts): `bars` for an array as bars,
 * `cells` for one or more labelled arrays of boxes, `tree` for a binary tree.
 * Graph, table, timeline, frames and scatter follow.
 */
export type ViewKind = 'bars' | 'cells' | 'tree'

export type CourseSlug = 'dsa' | 'daa' | 'os' | 'dbms' | 'ai-ml'
export type Difficulty = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'

/** Everything the algorithm page shows about an algorithm, besides the replay itself. */
export type AlgorithmMeta = {
  slug: string
  name: string
  course: CourseSlug
  courseName: string
  topic: string
  difficulty: Difficulty
  /**
   * Whether guests may open it (Algorithm.guest_access, CAT-9). The catalogue API is the
   * authority; this value is what the seed script writes, and what the page falls back on
   * while the API does not list the algorithm yet.
   */
  guestAccess: boolean
  /** One sentence, shown under the title. */
  summary: string
  /** Paragraphs for the "About" section. */
  description: string[]
  /** Ordered steps for the "How it works" section. */
  howItWorks: { title: string; body: string }[]
  complexity: { best: string; average: string; worst: string; space: string }
  /** Short facts such as "Stable" or "In place". */
  properties: { label: string; value: string; hint: string }[]
  /** Pseudocode lines; Step.line indexes into this list. */
  pseudocode: string[]
  /** Legend entries for the colours used in `marks`. */
  legend: { mark: string; label: string }[]
  /** Metric keys to show, in order, with labels. */
  metrics: { key: string; label: string }[]
}

/** A named sample input. Guests can only run these (BR-2: no custom input without an account). */
export type Preset<I> = { id: string; label: string; input: I }

export type AlgorithmModule<I, S, R> = {
  meta: AlgorithmMeta
  view: ViewKind
  presets: Preset<I>[]
  /** Smallest and largest input the module accepts (the backend's max_input_size caps it again). */
  inputLimits: { min: number; max: number }
  /**
   * Optional second, single-value field shown beside the list box, for example the
   * target of a search. Its text reaches `parseInput` as `extra`.
   */
  extraField?: { label: string; placeholder: string }
  /**
   * Optional drop-down shown before the list box, for example the operation to run on a
   * binary search tree. Its option id reaches `parseInput` as `choice`. An option with
   * `needsExtra: false` hides the extra field.
   */
  choiceField?: { label: string; options: { id: string; label: string; needsExtra?: boolean }[] }
  /** Turns user text (the list, plus the extra field and choice when there are some) into an input, or returns an error message. */
  parseInput(text: string, extra?: string, choice?: string): { ok: true; input: I } | { ok: false; error: string }
  /** The list part of an input, as the user would type it. */
  formatInput(input: I): string
  /** The extra field's value for an input. Set it together with `extraField`. */
  formatExtra?(input: I): string
  /** The choice field's option id for an input. Set it together with `choiceField`. */
  formatChoice?(input: I): string
  randomInput(size: number): I
  run(input: I, emit: Emit<S>): R
}
