import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { unsplash, unsplashSrcSet } from '../../content/home'
import { CourseTopics } from './CourseTopics'
import { scrollPointTo } from './scrollPlacement'
import { SectionHeading } from './SectionHeading'
import type { HomeAlgorithm, HomeCatalogueState } from './useHomeCatalogue'

/*
 * The course explorer, in three steps on one section:
 *   1. a carousel of big course cards that wraps around: the focused course in the middle,
 *      one neighbour on each side behind frosted glass; clicking a side card, the arrows,
 *      arrow keys or a swipe rotate it,
 *   2. clicking the focused card opens a CourseTopics panel below the carousel (it places
 *      itself on screen, see CourseTopics) with that course's topics (Sorting, Searching, Trees…) as buttons,
 *   3. the algorithms in the chosen topic, each linking to its page.
 * Nothing navigates until an algorithm is clicked. Rotating to another course closes the
 * panel. A link to /#<course slug> (footer, breadcrumbs) opens the panel for that course.
 */

/** Topics in the order their first algorithm appears, each with its algorithms. */
function groupByTopic(algorithms: HomeAlgorithm[]) {
  const topics = new Map<string, HomeAlgorithm[]>()
  for (const a of algorithms) topics.set(a.topic, [...(topics.get(a.topic) ?? []), a])
  return [...topics].map(([name, items]) => ({ name, items }))
}

/** Where a card sits relative to the focused one: 0 centre, -1/1 the sides, anything else hidden. Wraps around. */
function offsetOf(i: number, active: number, n: number) {
  const half = Math.floor(n / 2)
  return ((i - active + n + half) % n) - half
}

/* Card placement per offset. translateX is in % of the card's own width. */
const PLACE: Record<'centre' | 'left' | 'right' | 'hiddenLeft' | 'hiddenRight', string> = {
  centre: 'translate-x-0 scale-100 opacity-100 z-30',
  left: '-translate-x-[72%] scale-[0.8] opacity-100 z-20',
  right: 'translate-x-[72%] scale-[0.8] opacity-100 z-20',
  hiddenLeft: '-translate-x-[120%] scale-[0.6] opacity-0 z-10 pointer-events-none',
  hiddenRight: 'translate-x-[120%] scale-[0.6] opacity-0 z-10 pointer-events-none',
}
const placeFor = (offset: number) =>
  offset === 0 ? PLACE.centre : offset === -1 ? PLACE.left : offset === 1 ? PLACE.right : offset < 0 ? PLACE.hiddenLeft : PLACE.hiddenRight

export function Courses({ catalogue }: { catalogue: HomeCatalogueState }) {
  const ready = catalogue.status === 'ready'
  const loading = catalogue.status === 'loading'
  const courses = useMemo(() => (catalogue.status === 'ready' ? catalogue.courses : []), [catalogue])
  const n = courses.length
  const [active, setActive] = useState(0)
  // 0 while the topics panel is closed; each opening bumps it, so the panel remounts and scrolls into view again.
  const [opened, setOpened] = useState(0)
  const open = useCallback(() => setOpened((k) => k + 1), [])
  const carousel = useRef<HTMLDivElement>(null)
  // Kept outside the effect: it re-binds after every rotation, before the click that ends a swipe arrives.
  const swipe = useRef<{ from: number | null; swiped: boolean }>({ from: null, swiped: false })

  const course = n ? courses[((active % n) + n) % n] : undefined
  const topics = useMemo(
    () => (catalogue.status === 'ready' && course ? groupByTopic(catalogue.library[course.code] ?? []) : []),
    [catalogue, course],
  )

  /** Focuses a course (wrapping around the ends) and closes the topics panel of the previous one. */
  const show = useCallback(
    (index: number) => {
      if (!n) return
      setActive(((index % n) + n) % n)
      setOpened(0)
    },
    [n],
  )
  const step = useCallback((direction: -1 | 1) => show(active + direction), [show, active])

  // Arrow keys (while focus is inside the carousel) and horizontal swipes rotate it.
  useEffect(() => {
    const el = carousel.current
    if (!el) return
    const swipeState = swipe.current
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
      e.preventDefault()
      step(e.key === 'ArrowLeft' ? -1 : 1)
    }
    const onDown = (e: PointerEvent) => {
      swipeState.from = e.clientX
      swipeState.swiped = false
    }
    const onUp = (e: PointerEvent) => {
      const { from } = swipeState
      swipeState.from = null
      if (from === null || Math.abs(e.clientX - from) < 40) return
      swipeState.swiped = true
      step(e.clientX < from ? 1 : -1)
    }
    // A swipe that ends on a side card must not also count as a click on it.
    const onClick = (e: MouseEvent) => {
      if (!swipeState.swiped) return
      swipeState.swiped = false
      e.stopPropagation()
      e.preventDefault()
    }
    el.addEventListener('keydown', onKey)
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('click', onClick, true)
    return () => {
      el.removeEventListener('click', onClick, true)
      el.removeEventListener('keydown', onKey)
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointerup', onUp)
    }
  }, [step])

  /** Scrolls so the carousel sits in the middle of the screen below the header. */
  const centreCarousel = useCallback(() => {
    const el = carousel.current
    if (!el) return
    const box = el.getBoundingClientRect()
    scrollPointTo(el, box.top + box.height / 2, 0.5, { belowHeader: true })
  }, [])

  // Links to #courses ("Browse algorithms", the header and footer) centre the carousel rather
  // than jumping to the top of the section. The URL is left alone: the click is fully handled here.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const link = (e.target as Element | null)?.closest?.('a[href="#courses"], a[href="/#courses"]')
      if (!link) return
      e.preventDefault()
      centreCarousel()
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [centreCarousel])

  // /#dsa and friends (footer links, the algorithm page breadcrumb) open that course's topics,
  // and the panel places itself; /#courses from another page centres the carousel.
  useEffect(() => {
    if (!ready) return
    const fromHash = () => {
      if (window.location.hash === '#courses') return centreCarousel()
      const slug = decodeURIComponent(window.location.hash.slice(1))
      const index = courses.findIndex((c) => c.slug === slug)
      if (index < 0) return
      show(index)
      // A course without topics has nothing to open: it is only brought to the middle.
      if (courses[index].topics.length > 0) open()
    }
    fromHash()
    window.addEventListener('hashchange', fromHash)
    return () => window.removeEventListener('hashchange', fromHash)
  }, [ready, courses, show, open, centreCarousel])

  return (
    <section id="courses" className="section" aria-labelledby="courses-title">
      <div className="container-page flow [--flow-space:2.5rem]">
        <SectionHeading
          id="courses-title"
          eyebrow={n ? `${n} courses, one place` : 'Courses'}
          title="Every course in the core CS track"
          align="center"
        >
          Pick a course, then a topic, then the algorithm you want to watch. Each module follows your course
          outline, so what you see matches what you hear in lectures.
        </SectionHeading>

        {/* 1. Course carousel: the focused course in the middle, its neighbours behind glass on each side. */}
        <div
          role="region"
          aria-roledescription="carousel"
          aria-label="Courses"
          aria-busy={loading}
          ref={carousel}
          className="relative touch-pan-y select-none"
        >
          <div className="relative h-[27rem] overflow-hidden sm:h-[31rem]">
            {loading && (
              <div className="absolute inset-y-4 left-1/2 w-[82%] -translate-x-1/2 sm:w-[58%] lg:w-[46%]" aria-hidden="true">
                <div className="surface h-full overflow-hidden">
                  <div className="skeleton h-3/5 rounded-none" />
                  <div className="space-y-3 p-6">
                    <div className="skeleton h-3 w-24" />
                    <div className="skeleton h-7 w-3/4" />
                    <div className="skeleton h-4 w-full" />
                  </div>
                </div>
              </div>
            )}
            {courses.map((c, i) => {
              const offset = offsetOf(i, active, n)
              const centre = offset === 0
              const side = Math.abs(offset) === 1
              // Courses without published topics show only their name: no count, no topics to open.
              const hasTopics = c.topics.length > 0
              return (
                <div
                  key={c.code}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${i + 1} of ${n}: ${c.title}`}
                  aria-hidden={centre || side ? undefined : true}
                  className={`absolute inset-y-4 left-[9%] w-[82%] transition-[translate,scale,opacity] duration-500 ease-out-quart motion-reduce:transition-none sm:left-[21%] sm:w-[58%] lg:left-[27%] lg:w-[46%] ${placeFor(offset)}`}
                >
                  <button
                    type="button"
                    tabIndex={centre || side ? 0 : -1}
                    aria-current={centre ? 'true' : undefined}
                    aria-label={centre ? `${c.title}, selected` : `Show ${c.title}`}
                    // The focused card opens (or closes) its topics panel; a side card rotates to the middle.
                    aria-expanded={centre && hasTopics ? opened > 0 : undefined}
                    aria-controls={centre && opened > 0 ? 'course-topics' : undefined}
                    onClick={() => (!centre ? show(i) : !hasTopics ? undefined : opened > 0 ? setOpened(0) : open())}
                    className={`group surface relative flex h-full w-full flex-col overflow-hidden text-left transition-shadow duration-500 ${
                      centre && !hasTopics ? 'cursor-default' : 'cursor-pointer'
                    } ${
                      centre ? 'shadow-overlay ring-2 ring-primary ring-offset-2 ring-offset-base-100' : ''
                    }`}
                  >
                    <div className="min-h-0 flex-1 overflow-hidden bg-base-300">
                      <img
                        src={unsplash(c.image.id, 960)}
                        srcSet={unsplashSrcSet(c.image.id)}
                        sizes="(width >= 64rem) 46vw, (width >= 40rem) 58vw, 82vw"
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="size-full object-cover transition-transform duration-700 ease-out-quart group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="flex flex-col gap-2 p-5 sm:p-6">
                      <div className="flex items-center justify-between gap-3 text-caption text-muted">
                        <span className="font-mono">
                          {String(i + 1).padStart(2, '0')} · {c.code}
                        </span>
                        {hasTopics && (
                          <span>
                            {c.algorithms} {c.algorithms === 1 ? 'algorithm' : 'algorithms'}
                          </span>
                        )}
                      </div>
                      <h3 className="text-h3">{c.title}</h3>
                      {hasTopics && <p className="line-clamp-2 text-small text-muted">{c.topics.join(' · ')}</p>}
                      {centre && hasTopics && (
                        <span className="mt-1 inline-flex items-center gap-1.5 text-small font-medium text-primary" aria-hidden="true">
                          {opened > 0 ? 'Hide topics' : 'View topics'}
                          <ChevronDown
                            className={`size-4 transition-transform duration-300 ${opened > 0 ? 'rotate-180' : 'group-hover:translate-y-0.5'}`}
                          />
                        </span>
                      )}
                    </div>
                    {/* Frosted glass over the side cards: still partly readable, clearly not in focus. */}
                    {!centre && (
                      <span
                        className="pointer-events-none absolute inset-0 rounded-[inherit] bg-base-100/35 backdrop-blur-[3px] transition-colors group-hover:bg-base-100/20"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </div>
              )
            })}
          </div>

          {/* Big arrows on either side of the carousel, over the edge of the side cards. */}
          {n > 1 && (
            <>
              <button
                type="button"
                className="btn btn-circle btn-lg absolute top-1/2 left-0 z-40 -translate-y-1/2 border-hairline bg-base-100/85 shadow-overlay backdrop-blur-sm hover:bg-base-100 sm:left-2"
                onClick={() => step(-1)}
                aria-label="Previous course"
              >
                <ChevronLeft className="size-6" aria-hidden="true" />
              </button>
              <button
                type="button"
                className="btn btn-circle btn-lg absolute top-1/2 right-0 z-40 -translate-y-1/2 border-hairline bg-base-100/85 shadow-overlay backdrop-blur-sm hover:bg-base-100 sm:right-2"
                onClick={() => step(1)}
                aria-label="Next course"
              >
                <ChevronRight className="size-6" aria-hidden="true" />
              </button>
            </>
          )}
        </div>

        {/* 2 and 3. Opens on a click on the focused card: its topics, then the algorithms of the chosen topic. */}
        {ready && !course && <p className="text-center text-small text-muted">No courses are published yet.</p>}
        {catalogue.status === 'error' && (
          <p className="text-center text-small text-muted" role="alert">
            Couldn't load the courses ({catalogue.message}). Refresh the page to try again.
          </p>
        )}
        {course && opened > 0 && (
          <CourseTopics
            key={`${course.code}-${opened}`}
            id="course-topics"
            title={course.title}
            topics={topics}
            onClose={() => setOpened(0)}
          />
        )}

      </div>
    </section>
  )
}
