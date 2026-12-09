import { Clock, Lock, PlayCircle, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { hasModule } from '../../engine/registry'
import { scrollPointTo } from './scrollPlacement'
import type { HomeAlgorithm } from './useHomeCatalogue'

/*
 * The panel that opens below the course carousel once a course card is clicked: the course's
 * topics as buttons; once a topic is picked, a fixed-height box below them lists its algorithms,
 * each linking to its page (fewer than fit leave empty space below; more scroll inside the box).
 * Scrolling: when it mounts, the topics land at the top of the lower third of the screen; when
 * a topic is picked, they move near the middle of the top third, so the whole algorithm box
 * fits below them. Remount it (new `key`) for another course so the topic choice starts afresh
 * and the scroll happens again.
 */

/** Where the topics sit, as a fraction of the screen height: top of the lower third, then mid top third. */
const TOPICS_ON_OPEN = 2 / 3
const TOPICS_ON_PICK = 1 / 6

export type CourseTopic = { name: string; items: HomeAlgorithm[] }

/**
 * Scrolls the topics (`block`, inside `card`, inside `panel`) to `fraction` of the screen height.
 * The card may be mid entrance animation, so the topics' position is taken relative to the card
 * and added to the panel's untransformed top.
 */
function placeTopics(panel: HTMLElement | null, card: HTMLElement | null, block: HTMLElement | null, fraction: number) {
  if (!panel || !card) return
  const target = block ?? card
  const y = panel.getBoundingClientRect().top + target.getBoundingClientRect().top - card.getBoundingClientRect().top
  scrollPointTo(panel, y, fraction)
}

export function CourseTopics({
  id,
  title,
  topics,
  onClose,
}: {
  id: string
  title: string
  topics: CourseTopic[]
  onClose: () => void
}) {
  const [topic, setTopic] = useState<string | null>(null)
  const panel = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const topicsBlock = useRef<HTMLDivElement>(null)
  const algorithms = topics.find((t) => t.name === topic)?.items ?? []

  // On open: topics to the top of the lower third, and focus on the panel for keyboard and screen-reader users.
  useEffect(() => {
    placeTopics(panel.current, card.current, topicsBlock.current, TOPICS_ON_OPEN)
    panel.current?.focus({ preventScroll: true })
  }, [])

  // After a topic is picked and its algorithm box has rendered (so the page is tall enough), move the topics up.
  useEffect(() => {
    if (topic) placeTopics(panel.current, card.current, topicsBlock.current, TOPICS_ON_PICK)
  }, [topic])

  return (
    <div id={id} ref={panel} tabIndex={-1} role="region" aria-label={`${title} topics and algorithms`} className="outline-none">
      <div ref={card} className="surface animate-rise-in overflow-hidden motion-reduce:animate-none">
        <div className="flex items-center justify-between gap-3 border-b border-hairline px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h3 className="text-h4">{title}</h3>
            <p className="text-caption text-muted">
              {topics.length} {topics.length === 1 ? 'topic' : 'topics'}
            </p>
          </div>
          <button type="button" className="btn btn-sm btn-ghost btn-square" onClick={onClose} aria-label={`Close ${title}`}>
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        {topics.length === 0 ? (
          <p className="px-5 py-10 text-center text-small text-muted sm:px-6">No algorithms are published for this course yet.</p>
        ) : (
          <>
            <div ref={topicsBlock} className="px-5 py-5 sm:px-6">
              <p className="eyebrow mb-3">Topics</p>
              <ul className="flex flex-wrap gap-2" aria-label={`${title} topics`}>
                {topics.map((t) => (
                  <li key={t.name}>
                    <button
                      type="button"
                      aria-pressed={t.name === topic}
                      onClick={() => setTopic(t.name)}
                      className={`btn btn-sm ${t.name === topic ? 'btn-neutral' : 'btn-line'}`}
                    >
                      {t.name}
                      <span className={`text-caption ${t.name === topic ? 'opacity-70' : 'text-muted'}`}>{t.items.length}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Only once a topic is picked; same height whatever the topic: short lists leave space below, long ones scroll inside. */}
            {topic && (
              <div className="h-[min(26rem,50svh)] overflow-y-auto overscroll-contain border-t border-hairline">
                <ul key={topic} className="stack-divided animate-rise-in motion-reduce:animate-none" aria-label={`${topic} algorithms`}>
                  {algorithms.map((a) => (
                    <li key={a.slug}>
                      {hasModule(a.slug) ? (
                        <Link
                          to={`/algorithms/${a.slug}`}
                          className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-base-200 sm:px-6"
                        >
                          <span className="min-w-0 flex-1 truncate font-medium">{a.name}</span>
                          <span className="badge badge-sm badge-ghost hidden sm:inline-flex">{a.level}</span>
                          {!a.locked ? (
                            <span className="inline-flex w-24 items-center justify-end gap-1.5 text-caption font-medium text-secondary">
                              <PlayCircle className="size-4" aria-hidden="true" /> Open
                            </span>
                          ) : (
                            <span className="inline-flex w-24 items-center justify-end gap-1.5 text-caption text-subtle">
                              <Lock className="size-3.5" aria-hidden="true" /> Account
                            </span>
                          )}
                        </Link>
                      ) : (
                        // In the catalogue, but its visualisation is not built yet: listed, not linked.
                        <div className="flex items-center gap-4 px-5 py-4 text-muted sm:px-6">
                          <span className="min-w-0 flex-1 truncate font-medium">{a.name}</span>
                          <span className="badge badge-sm badge-ghost hidden sm:inline-flex">{a.level}</span>
                          <span className="inline-flex w-24 items-center justify-end gap-1.5 text-caption text-subtle">
                            <Clock className="size-3.5" aria-hidden="true" /> Coming soon
                          </span>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
