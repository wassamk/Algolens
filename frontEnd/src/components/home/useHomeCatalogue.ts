import { coursePhotos } from '../../content/home'
import { getAlgorithms, getCourses, type AlgorithmSummary, type Course as ApiCourse, type Difficulty } from '../../lib/catalogue'
import { useApi } from '../../lib/useApi'
import { useAuthStatus } from '../../stores/authStore'

/*
 * Loads the homepage catalogue from the API (GET /courses and GET /algorithms in parallel)
 * and maps it to what the course explorer (Courses.tsx) renders. The API is the only source
 * of courses, topics and algorithms (seeded by backEnd/scripts/seedCatalogue.js); only the
 * course photos come from content/home.ts, matched by course code.
 */

/** One algorithm as the course explorer lists it. */
export type HomeAlgorithm = {
  name: string
  slug: string
  topic: string
  level: 'Intro' | 'Core' | 'Advanced'
  /** guest_access: a guest may open it */
  guest: boolean
  /** The current visitor cannot open it (is_locked from the API) */
  locked: boolean
}

export type HomeCourse = {
  code: string
  /** Anchor for /#<slug> links, e.g. "ai-ml" for AI/ML. */
  slug: string
  title: string
  /** Published algorithms in the course. */
  algorithms: number
  /** Published topic names, in display order. */
  topics: string[]
  image: { id: string; alt: string }
}

export type HomeCatalogue = {
  courses: HomeCourse[]
  /** Algorithms per course code. */
  library: Record<string, HomeAlgorithm[]>
}

export type HomeCatalogueState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | ({ status: 'ready' } & HomeCatalogue)

const LEVEL: Record<Difficulty, HomeAlgorithm['level']> = {
  BEGINNER: 'Intro',
  INTERMEDIATE: 'Core',
  ADVANCED: 'Advanced',
}

// Used for a course that content/home.ts has no photo for.
const FALLBACK_IMAGE = { id: 'photo-1555066931-4365d14bab8c', alt: 'Code on a laptop screen' }

export const courseAnchor = (code: string) => code.toLowerCase().replace(/[^a-z0-9]+/g, '-')

export function toHome(courses: ApiCourse[], algorithms: AlgorithmSummary[]): HomeCatalogue {
  const topicInfo = new Map(courses.flatMap((c) => c.topics.map((t) => [t._id, { name: t.name, courseCode: c.code }] as const)))
  const topicOrder = new Map(courses.flatMap((c) => c.topics.map((t) => [t.name, t.display_order] as const)))

  const library: Record<string, HomeAlgorithm[]> = Object.fromEntries(courses.map((c) => [c.code, []]))
  for (const a of algorithms) {
    const topic = topicInfo.get(a.topic_id)
    if (!topic) continue
    library[topic.courseCode].push({
      name: a.name,
      slug: a.slug,
      topic: topic.name,
      level: LEVEL[a.difficulty],
      guest: a.guest_access,
      locked: a.is_locked,
    })
  }
  // Topics in their display order (the explorer groups by first appearance). The sort is
  // stable, so algorithms keep the API's A–Z order within a topic.
  const order = (a: HomeAlgorithm) => topicOrder.get(a.topic) ?? 0
  for (const list of Object.values(library)) list.sort((x, y) => order(x) - order(y))

  return {
    library,
    courses: courses.map((c) => ({
      code: c.code,
      slug: courseAnchor(c.code),
      title: c.name,
      algorithms: c.topics.reduce((n, t) => n + t.algorithm_count, 0),
      topics: c.topics.map((t) => t.name),
      image: coursePhotos[c.code] ?? FALLBACK_IMAGE,
    })),
  }
}

export function useHomeCatalogue(): HomeCatalogueState {
  // Wait until the session is restored, so a signed-in user is never served guest
  // results (is_locked depends on who asks), and fetch again when they sign in or out.
  const auth = useAuthStatus()
  const state = useApi(
    (signal) => Promise.all([getCourses({ signal }), getAlgorithms({}, { signal })]),
    [auth],
    { enabled: auth !== 'unknown' },
  )

  if (state.status === 'loading') return { status: 'loading' }
  if (state.status === 'error') return { status: 'error', message: state.error.message }
  return { status: 'ready', ...toHome(...state.data) }
}
