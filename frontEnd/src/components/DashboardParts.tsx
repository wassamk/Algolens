import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowRightIcon, type Icon } from '@phosphor-icons/react'
import type { RoleSection } from '../navigation'
import type { ApiState } from '../lib/useApi'

// Building blocks shared by the learner and admin dashboards.

export function DashboardHeader({ title, subtitle, children }: { title: string; subtitle: string; children?: ReactNode }) {
  return (
    <header className="dash-header">
      <h1>{title}</h1>
      <p>{subtitle}</p>
      {children}
    </header>
  )
}

export function StatTile({
  icon: TileIcon,
  label,
  value,
  to,
  hint,
}: {
  icon: Icon
  label: string
  value: number | string | undefined
  to?: string
  hint?: string
}) {
  const body = (
    <>
      <span className="stat-icon">
        <TileIcon weight="duotone" aria-hidden />
      </span>
      <span className="stat-text">
        <span className="stat-value">{value ?? '–'}</span>
        <span className="stat-label">{label}</span>
        {hint && <span className="stat-hint">{hint}</span>}
      </span>
    </>
  )
  return (
    <li>
      {to ? (
        <Link to={to} className="stat-tile">
          {body}
        </Link>
      ) : (
        <div className="stat-tile">{body}</div>
      )}
    </li>
  )
}

// A titled box that shows loading / error / empty states around its content.
export function Panel<T>({
  title,
  state,
  isEmpty,
  empty,
  to,
  children,
}: {
  title: string
  state: ApiState<T>
  isEmpty: (data: T) => boolean
  empty: string
  to?: string
  children: (data: T) => ReactNode
}) {
  let content: ReactNode
  if (state.loading) content = <p className="panel-note">Loading…</p>
  else if (state.error) content = <p className="panel-note panel-error" role="alert">{state.error}</p>
  else if (!state.data || isEmpty(state.data)) content = <p className="panel-note">{empty}</p>
  else content = children(state.data)

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{title}</h2>
        {to && (
          <Link to={to} className="panel-link">
            View all <ArrowRightIcon weight="bold" aria-hidden />
          </Link>
        )}
      </div>
      {content}
    </section>
  )
}

export function QuickLinks({ section, title = 'Go to' }: { section: RoleSection; title?: string }) {
  return (
    <section>
      <h2 className="dash-section-title">{title}</h2>
      <ul className="quick-links">
        {section.items.map(({ path, label, description, icon: ItemIcon }) => (
          <li key={path}>
            <Link to={`${section.base}/${path}`} className="quick-link">
              <ItemIcon weight="duotone" aria-hidden />
              <span>
                <strong>{label}</strong>
                <span>{description}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function Badge({ tone = 'neutral', children }: { tone?: 'neutral' | 'info' | 'warning' | 'success' | 'danger'; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}
