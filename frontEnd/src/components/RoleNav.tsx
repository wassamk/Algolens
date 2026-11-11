import { NavLink } from 'react-router'
import { HouseLineIcon } from '@phosphor-icons/react'
import type { RoleSection } from '../navigation'

// Second nav bar with the logged-in user's dashboard items.
// NavLink marks the current page with aria-current="page", which gets the metallic active style.
function RoleNav({ section }: { section: RoleSection }) {
  return (
    <nav aria-label={section.title} className="role-nav">
      <ul className="container">
        <li>
          <NavLink to={section.base} end className="btn nav-link">
            <HouseLineIcon weight="bold" aria-hidden />
            <span className="btn-label">Overview</span>
          </NavLink>
        </li>
        {section.items.map(({ path, label, icon: ItemIcon }) => (
          <li key={path}>
            <NavLink to={`${section.base}/${path}`} className="btn nav-link">
              <ItemIcon weight="bold" aria-hidden />
              <span className="btn-label">{label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export default RoleNav
