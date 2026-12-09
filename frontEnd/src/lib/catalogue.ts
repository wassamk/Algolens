import { api } from './api'

// Public catalogue endpoints (backEnd/Routes/catalogue.js). The types mirror the JSON the
// routes send: Mongoose lean documents, so ids are strings and dates are ISO strings.

export type Difficulty = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'

export type Topic = {
  _id: string
  course_id: string
  name: string
  display_order: number
  algorithm_count: number
  guest_algorithm_count: number
}

export type Course = {
  _id: string
  code: string
  name: string
  display_order: number
  topics: Topic[]
}

export type AlgorithmSummary = {
  _id: string
  topic_id: string
  name: string
  slug: string
  summary: string
  time_best: string
  time_average: string
  time_worst: string
  space_complexity: string
  difficulty: Difficulty
  max_input_size: number
  guest_access: boolean
  /** True when the current visitor cannot open it (a guest and no guest_access). */
  is_locked: boolean
  is_bookmarked: boolean
}

export type AlgorithmFilters = {
  q?: string
  /** Course code or id */
  course?: string
  topic?: string
  difficulty?: Difficulty
  bookmarked?: boolean
  /** Only algorithms a guest can open */
  guest?: boolean
}

type Options = { signal?: AbortSignal }

/** CAT-1: published courses in display order, each with its published topics and algorithm counts. */
export async function getCourses({ signal }: Options = {}) {
  const res = await api.get<{ courses: Course[] }>('/courses', { signal })
  return res.data.courses
}

/** CAT-2, CAT-3, CAT-6: search and filter the visible algorithms. */
export async function getAlgorithms(filters: AlgorithmFilters = {}, { signal }: Options = {}) {
  const params = Object.fromEntries(
    Object.entries(filters)
      .filter(([, v]) => v !== undefined && v !== '' && v !== false)
      .map(([k, v]) => [k, String(v)]),
  )
  const res = await api.get<{ algorithms: AlgorithmSummary[] }>('/algorithms', { params, signal })
  return res.data.algorithms
}

/** What the current visitor may do with one algorithm (part of GET /algorithms/:slug). */
export type AlgorithmAccess = { guest: boolean; custom_input: boolean }

/**
 * Opens one algorithm. Guests get 401 ACCOUNT_REQUIRED for algorithms without guest
 * access (CAT-9); an unknown or unpublished slug is 404 NOT_FOUND.
 */
export async function getAlgorithmAccess(slug: string, { signal }: { signal?: AbortSignal } = {}) {
  const res = await api.get<{ access: AlgorithmAccess }>(`/algorithms/${encodeURIComponent(slug)}`, { signal })
  return res.data.access
}
