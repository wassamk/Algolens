import {
  BookmarkSimpleIcon,
  ChatCircleTextIcon,
  DatabaseIcon,
  ExportIcon,
  StarIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react'
import { useAuth } from '../auth/useAuth'
import { sections } from '../navigation'
import { useApi } from '../lib/useApi'
import { formatDate, statusTone, titleCase } from '../lib/format'
import { Badge, DashboardHeader, Panel, QuickLinks, StatTile } from './DashboardParts'

type AlgorithmRef = { _id: string; name: string; slug: string; difficulty?: string } | null

type Bookmark = { _id: string; algorithm_id: AlgorithmRef; created_at: string }
type Feedback = {
  _id: string
  algorithm_id: AlgorithmRef
  type: 'RATING' | 'BUG' | 'SUGGESTION'
  rating?: number
  message?: string
  status: string
  created_at: string
}
type Dataset = { _id: string; owner_id: string | null }

const RECENT = 5
const difficultyTone = (d?: string) => (d === 'ADVANCED' ? 'danger' : d === 'INTERMEDIATE' ? 'warning' : 'success')

// Protected: learners only (see App.tsx). Counts and recent activity from /me/*.
function LearnerDashboard() {
  const { user } = useAuth()
  const section = sections.LEARNER
  const link = (path: string) => `${section.base}/${path}`

  const bookmarks = useApi<{ bookmarks: Bookmark[] }>('/me/bookmarks')
  const exportsState = useApi<{ exports: unknown[] }>('/me/exports')
  const datasets = useApi<{ datasets: Dataset[] }>('/me/datasets')
  const feedback = useApi<{ feedback: Feedback[] }>('/me/feedback')

  // /me/datasets also returns the built-in ones (owner_id null); count only the learner's uploads.
  const ownDatasets = datasets.data?.datasets.filter((d) => d.owner_id).length

  return (
    <>
      <DashboardHeader title={section.title} subtitle={`Welcome back, ${user?.full_name.split(' ')[0] ?? ''}.`}>
        {user && !user.is_verified && (
          <p className="callout" role="status">
            <WarningCircleIcon weight="fill" aria-hidden />
            <span>Verify your e-mail to upload datasets and give feedback. Check your inbox for the link.</span>
          </p>
        )}
      </DashboardHeader>

      <ul className="stat-grid">
        <StatTile icon={BookmarkSimpleIcon} label="Bookmarks" value={bookmarks.data?.bookmarks.length} to={link('bookmarks')} />
        <StatTile icon={ExportIcon} label="Exports" value={exportsState.data?.exports.length} to={link('exports')} />
        <StatTile icon={DatabaseIcon} label="My datasets" value={ownDatasets} to={link('datasets')} />
        <StatTile icon={ChatCircleTextIcon} label="Feedback sent" value={feedback.data?.feedback.length} to={link('feedback')} />
      </ul>

      <div className="panel-grid">
        <Panel
          title="Recent bookmarks"
          state={bookmarks}
          isEmpty={(d) => d.bookmarks.length === 0}
          empty="No bookmarks yet. Bookmark an algorithm to find it here."
          to={link('bookmarks')}
        >
          {(d) => (
            <ul className="panel-list">
              {d.bookmarks.slice(0, RECENT).map((b) => (
                <li key={b._id}>
                  <span className="item-main">{b.algorithm_id?.name ?? 'Removed algorithm'}</span>
                  {b.algorithm_id?.difficulty && (
                    <Badge tone={difficultyTone(b.algorithm_id.difficulty)}>{titleCase(b.algorithm_id.difficulty)}</Badge>
                  )}
                  <span className="item-meta">{formatDate(b.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="My feedback"
          state={feedback}
          isEmpty={(d) => d.feedback.length === 0}
          empty="You haven't sent any ratings or reports yet."
          to={link('feedback')}
        >
          {(d) => (
            <ul className="panel-list">
              {d.feedback.slice(0, RECENT).map((f) => (
                <li key={f._id}>
                  <span className="item-main">
                    {f.algorithm_id?.name ?? 'Removed algorithm'}
                    <span className="item-sub">
                      {f.type === 'RATING' ? (
                        <span className="rating" aria-label={`${f.rating} out of 5`}>
                          <StarIcon weight="fill" aria-hidden /> {f.rating}/5
                        </span>
                      ) : (
                        `${titleCase(f.type)}: ${f.message ?? ''}`
                      )}
                    </span>
                  </span>
                  <Badge tone={statusTone(f.status)}>{titleCase(f.status)}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <QuickLinks section={section} />
    </>
  )
}

export default LearnerDashboard
