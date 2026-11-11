import { ChatCircleTextIcon, PlayIcon, UserPlusIcon, UsersIcon } from '@phosphor-icons/react'
import { useAuth } from '../auth/useAuth'
import { sections } from '../navigation'
import { useApi } from '../lib/useApi'
import { formatDate, titleCase } from '../lib/format'
import { Badge, DashboardHeader, Panel, QuickLinks, StatTile } from './DashboardParts'

type Stats = {
  users: { total: number; new: number }
  runs: {
    total: number
    per_algorithm: {
      algorithm_id: string
      name: string
      course_code: string
      runs: number
      completion_rate: number
      average_rating: number | null
    }[]
  }
}
type Feedback = {
  _id: string
  type: 'RATING' | 'BUG' | 'SUGGESTION'
  message?: string
  rating?: number
  status: string
  created_at: string
  algorithm_id: { name: string } | null
  user_id: { full_name: string } | null
}
type AuditLog = {
  _id: string
  action: string
  target_type: string
  created_at: string
  admin_id: { full_name: string } | null
}

const RECENT = 5
const actionTone = (a: string) => (a === 'DELETE' || a === 'SUSPEND' ? 'danger' : a === 'CREATE' || a === 'ACTIVATE' ? 'success' : 'info')

// Protected: administrators only (see App.tsx). Summary of ADM-6..9 with links to each area.
function AdminDashboard() {
  const { user } = useAuth()
  const section = sections.ADMIN
  const link = (path: string) => `${section.base}/${path}`

  const stats = useApi<Stats>('/admin/stats') // last 30 days
  const openFeedback = useApi<{ feedback: Feedback[] }>('/admin/feedback?status=OPEN')
  const audit = useApi<{ logs: AuditLog[] }>('/admin/audit-logs')

  return (
    <>
      <DashboardHeader title={section.title} subtitle={`Signed in as ${user?.full_name ?? ''}. Figures cover the last 30 days.`} />

      <ul className="stat-grid">
        <StatTile icon={UsersIcon} label="Learners" value={stats.data?.users.total} to={link('users')} />
        <StatTile icon={UserPlusIcon} label="New learners" value={stats.data?.users.new} hint="last 30 days" to={link('users')} />
        <StatTile icon={PlayIcon} label="Simulation runs" value={stats.data?.runs.total} hint="last 30 days" to={link('stats')} />
        <StatTile icon={ChatCircleTextIcon} label="Open feedback" value={openFeedback.data?.feedback.length} to={link('feedback')} />
      </ul>

      <Panel
        title="Most-run algorithms"
        state={stats}
        isEmpty={(d) => d.runs.per_algorithm.length === 0}
        empty="No simulation runs in the last 30 days."
        to={link('stats')}
      >
        {(d) => (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Algorithm</th>
                  <th scope="col">Course</th>
                  <th scope="col" className="num">Runs</th>
                  <th scope="col" className="num">Completed</th>
                  <th scope="col" className="num">Rating</th>
                </tr>
              </thead>
              <tbody>
                {d.runs.per_algorithm.slice(0, RECENT).map((a) => (
                  <tr key={a.algorithm_id}>
                    <td>{a.name}</td>
                    <td>{a.course_code}</td>
                    <td className="num">{a.runs}</td>
                    <td className="num">{Math.round(a.completion_rate * 100)}%</td>
                    <td className="num">{a.average_rating === null ? '–' : a.average_rating.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div className="panel-grid">
        <Panel
          title="Open feedback"
          state={openFeedback}
          isEmpty={(d) => d.feedback.length === 0}
          empty="No open feedback. Nice."
          to={link('feedback')}
        >
          {(d) => (
            <ul className="panel-list">
              {d.feedback.slice(0, RECENT).map((f) => (
                <li key={f._id}>
                  <span className="item-main">
                    {f.algorithm_id?.name ?? 'Removed algorithm'}
                    <span className="item-sub">
                      {f.type === 'RATING' ? `Rated ${f.rating}/5` : f.message}
                      {' · '}
                      {f.user_id?.full_name ?? 'Deleted user'}
                    </span>
                  </span>
                  <Badge tone={f.type === 'BUG' ? 'danger' : 'neutral'}>{titleCase(f.type)}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Recent admin activity"
          state={audit}
          isEmpty={(d) => d.logs.length === 0}
          empty="No administrative actions recorded yet."
          to={link('audit-log')}
        >
          {(d) => (
            <ul className="panel-list">
              {d.logs.slice(0, RECENT).map((l) => (
                <li key={l._id}>
                  <Badge tone={actionTone(l.action)}>{titleCase(l.action)}</Badge>
                  <span className="item-main">
                    {titleCase(l.target_type)}
                    <span className="item-sub">by {l.admin_id?.full_name ?? 'unknown admin'}</span>
                  </span>
                  <span className="item-meta">{formatDate(l.created_at)}</span>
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

export default AdminDashboard
