import { Link } from 'react-router'
import {
  ArrowRightIcon,
  DatabaseIcon,
  ExportIcon,
  EyeIcon,
  GraduationCapIcon,
  PlayIcon,
  ShieldCheckIcon,
  SignInIcon,
  SquaresFourIcon,
  WarningCircleIcon,
  type Icon,
} from '@phosphor-icons/react'
import { useAuth } from '../auth/useAuth'
import type { User } from '../lib/api'
import LogoMark from './LogoMark'

const COURSES = ['DSA', 'DAA', 'OS', 'DBMS', 'AI/ML']

const FEATURES: { icon: Icon; title: string; text: string; courses?: boolean }[] = [
  {
    icon: PlayIcon,
    title: 'Step by step',
    text: 'Play, pause and scrub through every frame with the matching pseudocode line, explanation and variables.',
  },
  {
    icon: GraduationCapIcon,
    title: 'Five core courses',
    text: 'Sorting to scheduling, graphs to transactions, search to clustering.',
    courses: true,
  },
  {
    icon: ExportIcon,
    title: 'Export & share',
    text: 'Save any frame as PNG or SVG, results as CSV, or a whole run as a GIF.',
  },
  {
    icon: DatabaseIcon,
    title: 'Real data',
    text: 'Run the AI/ML algorithms on built-in datasets or your own CSV files.',
  },
]

function HeroVisual() {
  return (
    <div className="hero-visual" aria-hidden>
      <LogoMark className="hero-logo" />
    </div>
  )
}

function GuestHome() {
  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div>
          <p className="eyebrow">
            <EyeIcon weight="bold" aria-hidden />
            Algorithm visualizer for CS students
          </p>
          <h1 id="hero-title" className="hero-title">
            Watch algorithms <span className="metallic-text shine">think</span>
          </h1>
          <p className="hero-lead">
            Step through sorting, graphs, scheduling, transactions and more, one frame at a time. You can browse every
            visualization as a guest.
          </p>
          <p className="hero-lead">
            Create a free account to bookmark algorithms, export visualizations, upload datasets and give feedback.
          </p>
          <div className="hero-actions">
            <Link to="/signup" className="btn btn-primary">
              <span className="btn-label">Get started</span>
              <ArrowRightIcon weight="bold" className="icon-trailing" aria-hidden />
            </Link>
            <Link to="/login" className="btn btn-ghost">
              <SignInIcon weight="bold" aria-hidden />
              <span className="btn-label">Log in</span>
            </Link>
          </div>
        </div>
        <HeroVisual />
      </section>

      <section aria-labelledby="features-title">
        <div className="section-title">
          <h2 id="features-title">What you can do</h2>
        </div>
        <ul className="feature-grid">
          {FEATURES.map(({ icon: FeatureIcon, title, text, courses }) => (
            <li key={title} className="glass-card">
              <div className="card-icon">
                <FeatureIcon weight="duotone" aria-hidden />
              </div>
              <h3>{title}</h3>
              <p>{text}</p>
              {courses && (
                <div className="course-tags">
                  {COURSES.map((c) => (
                    <span key={c}>{c}</span>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}

function WelcomeHero({
  user,
  eyebrow,
  eyebrowIcon: EyebrowIcon,
  children,
}: {
  user: User
  eyebrow: string
  eyebrowIcon: Icon
  children: React.ReactNode
}) {
  return (
    <section className="hero hero-compact" aria-labelledby="hero-title">
      <div>
        <p className="eyebrow">
          <EyebrowIcon weight="bold" aria-hidden />
          {eyebrow}
        </p>
        <h1 id="hero-title" className="hero-title">
          Welcome back, <span className="metallic-text shine">{user.full_name.split(' ')[0]}</span>
        </h1>
        {children}
      </div>
      <HeroVisual />
    </section>
  )
}

function LearnerHome({ user }: { user: User }) {
  return (
    <WelcomeHero user={user} eyebrow="Learner" eyebrowIcon={GraduationCapIcon}>
      <p className="hero-lead">Pick up where you left off, or open your bookmarks and recent runs.</p>
      {!user.is_verified && (
        <p className="callout" role="status">
          <WarningCircleIcon weight="fill" aria-hidden />
          <span>
            Your e-mail isn't verified yet. Check your inbox for the link; uploading datasets and giving feedback need
            a verified account.
          </span>
        </p>
      )}
      <div className="hero-actions">
        <Link to="/learner" className="btn btn-primary">
          <SquaresFourIcon weight="bold" aria-hidden />
          <span className="btn-label">My dashboard</span>
          <ArrowRightIcon weight="bold" className="icon-trailing" aria-hidden />
        </Link>
      </div>
    </WelcomeHero>
  )
}

function AdminHome({ user }: { user: User }) {
  return (
    <WelcomeHero user={user} eyebrow="Administrator" eyebrowIcon={ShieldCheckIcon}>
      <p className="hero-lead">Manage courses, algorithms, datasets and users, and keep an eye on usage.</p>
      <div className="hero-actions">
        <Link to="/admin" className="btn btn-primary">
          <ShieldCheckIcon weight="bold" aria-hidden />
          <span className="btn-label">Admin panel</span>
          <ArrowRightIcon weight="bold" className="icon-trailing" aria-hidden />
        </Link>
      </div>
    </WelcomeHero>
  )
}

// Public home page: shows a different view for guests, learners and admins.
function Home() {
  const { user, loading } = useAuth()

  if (loading) return <p role="status">Loading…</p>
  if (!user) return <GuestHome />
  if (user.role === 'ADMIN') return <AdminHome user={user} />
  return <LearnerHome user={user} />
}

export default Home
