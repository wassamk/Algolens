import { Link } from 'react-router'
import { ArrowRightIcon, ShieldCheckIcon } from '@phosphor-icons/react'
import { useAuth } from '../auth/useAuth'
import type { User } from '../lib/api'
import Landing from './Landing'
import LogoMark from './LogoMark'

function AdminHome({ user }: { user: User }) {
  return (
    <section className="hero hero-compact" aria-labelledby="hero-title">
      <div>
        <p className="eyebrow">
          <ShieldCheckIcon weight="bold" aria-hidden />
          Administrator
        </p>
        <h1 id="hero-title" className="hero-title">
          Welcome back, {user.full_name.split(' ')[0]}
        </h1>
        <p className="hero-lead">Manage courses, algorithms, datasets and users, and keep an eye on usage.</p>
        <div className="hero-actions">
          <Link to="/admin" className="btn btn-primary">
            <ShieldCheckIcon weight="bold" aria-hidden />
            <span className="btn-label">Admin panel</span>
            <ArrowRightIcon weight="bold" aria-hidden />
          </Link>
        </div>
      </div>
      <div className="hero-visual" aria-hidden>
        <LogoMark />
      </div>
    </section>
  )
}

// Public home page. Guests and learners share the landing page (learners get full access
// and their shortcuts; guests get the plan and sign-up path); admins get a short welcome.
function Home() {
  const { user, loading } = useAuth()

  if (loading) return <p role="status">Loading…</p>
  if (user?.role === 'ADMIN') return <AdminHome user={user} />
  return <Landing user={user} />
}

export default Home
