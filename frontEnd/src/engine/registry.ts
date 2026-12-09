import type { AlgorithmModule, CourseSlug } from './types.ts'

/*
 * Maps an algorithm slug to its module. Each course is a separate chunk, loaded with
 * import() on first use, so the code for one course never ships with another's page.
 * To add an algorithm: export it from its course's index.ts and list its slug here.
 */

/**
 * Module shape the page and player work with. The input and result types differ per
 * algorithm (a list for sorting, a list plus a target for searching); the page only
 * passes inputs back to the same module, so it does not need to know them.
 * The same goes for the state: the player picks the view from `module.view`.
 */
export type RegisteredModule = AlgorithmModule<unknown, unknown, unknown>

const courses: Record<CourseSlug, () => Promise<{ modules: Record<string, RegisteredModule> }>> = {
  dsa: () => import('./courses/dsa/index.ts'),
  daa: () => Promise.resolve({ modules: {} }),
  os: () => Promise.resolve({ modules: {} }),
  dbms: () => Promise.resolve({ modules: {} }),
  'ai-ml': () => Promise.resolve({ modules: {} }),
}

const courseOf: Record<string, CourseSlug> = {
  'selection-sort': 'dsa',
  'bubble-sort': 'dsa',
  'insertion-sort': 'dsa',
  'merge-sort': 'dsa',
  'quick-sort': 'dsa',
  'heap-sort': 'dsa',
  'binary-search': 'dsa',
  'cocktail-sort': 'dsa',
  'counting-sort': 'dsa',
  'binary-search-tree': 'dsa',
}

export const hasModule = (slug: string) => slug in courseOf

/** Loads the module for a slug, or resolves null when no module exists yet. */
export async function loadModule(slug: string): Promise<RegisteredModule | null> {
  const course = courseOf[slug]
  if (!course) return null
  const { modules } = await courses[course]()
  return modules[slug] ?? null
}
