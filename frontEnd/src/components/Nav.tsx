import { Link, NavLink, useNavigate } from 'react-router'
import { SignInIcon, SignOutIcon, UserCircleIcon, UserPlusIcon } from '@phosphor-icons/react'
import { useAuth } from '../auth/useAuth'
import { sections } from '../navigation'
import RoleNav from './RoleNav'
import LogoMark from './LogoMark'

// Links change with who is logged in.
function Nav() {
  const { user, loading, logout } = useAuth()
  const navigate = useNavigate()

  async function handleLogout() {
    // Leave the protected page first; otherwise its guard sees the user disappear
    // and redirects to /login before we get the chance to go home.
    navigate('/')
    await logout()
  }

  const section = user ? sections[user.role] : null
  const SectionIcon = section?.icon

  return (
    <header className="site-header">
      <nav aria-label="Main" className="container main-nav">
        <Link to="/" className="brand" aria-label="AlgoLens home">
          <LogoMark className="brand-mark" size={38} />
          <span className="brand-name metallic-text">ALGOLENS</span>
        </Link>

        {!loading && (
          <div className="nav-actions">
            {!user || !section || !SectionIcon ? (
              <>
                <NavLink to="/login" className="btn btn-ghost btn-sm">
                  <SignInIcon weight="bold" aria-hidden />
                  <span className="btn-label">Log in</span>
                </NavLink>
                <NavLink to="/signup" className="btn btn-primary btn-sm">
                  <UserPlusIcon weight="bold" aria-hidden />
                  <span className="btn-label">Sign up</span>
                </NavLink>
              </>
            ) : (
              <>
                <span className="nav-user" title={user.email}>
                  <UserCircleIcon weight="duotone" aria-hidden />
                  {user.full_name}
                </span>
                <NavLink to={section.base} end className="btn btn-ghost btn-sm">
                  <SectionIcon weight="bold" aria-hidden />
                  <span className="btn-label">{section.title}</span>
                </NavLink>
                <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
                  <SignOutIcon weight="bold" aria-hidden />
                  <span className="btn-label">Log out</span>
                </button>
              </>
            )}
          </div>
        )}
      </nav>

      {/* Dashboard items for the logged-in user's role */}
      {section && <RoleNav section={section} />}
    </header>
  )
}

export default Nav
