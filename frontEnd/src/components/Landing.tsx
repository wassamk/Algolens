import { Link } from 'react-router'
import {
  ArrowDownIcon,
  ArrowRightIcon,
  CheckIcon,
  EyeIcon,
  GraduationCapIcon,
  ListNumbersIcon,
  LockSimpleIcon,
  PlayCircleIcon,
  SignInIcon,
  SlidersHorizontalIcon,
  SquaresFourIcon,
  UserIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react'
import type { User } from '../lib/api'
import { sections } from '../navigation'
import { COURSES } from '../content/courses'
import { GUEST_ACCESS, PLAN } from '../content/plans'
import { QuickLinks } from './DashboardParts'
import LogoMark from './LogoMark'

const STEPS = [
  {
    icon: ListNumbersIcon,
    title: 'Pick an algorithm',
    text: 'Browse five courses or search by name, topic or keyword. Every algorithm has its theory, complexity and pseudocode.',
  },
  {
    icon: SlidersHorizontalIcon,
    title: 'Set the input',
    text: 'Start from a preset example, or (with an account) enter your own array, graph, process table or schedule and tune every parameter.',
  },
  {
    icon: PlayCircleIcon,
    title: 'Step through it',
    text: 'Play, pause or move one frame at a time. The current pseudocode line, an explanation and the variables follow along.',
  },
]

function CheckList({ items }: { items: string[] }) {
  return (
    <ul className="check-list">
      {items.map((t) => (
        <li key={t}>
          <CheckIcon weight="bold" aria-hidden />
          {t}
        </li>
      ))}
    </ul>
  )
}

function GuestHero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div>
        <p className="eyebrow">
          <EyeIcon weight="bold" aria-hidden />
          Algorithm visualizer for CS students
        </p>
        <h1 id="hero-title" className="hero-title">
          Watch algorithms think
        </h1>
        <p className="hero-lead">
          AlgoLens turns the algorithms from your core CS courses into step-by-step animations. Sorting and trees,
          graphs, CPU scheduling, database transactions and machine learning, all in one place.
        </p>
        <p className="hero-lead">
          Look around as a guest with a few basic algorithms and preset values. An account unlocks every algorithm and
          your own input.
        </p>
        <div className="hero-actions">
          <a href="#courses" className="btn btn-primary">
            <ArrowDownIcon weight="bold" aria-hidden />
            <span className="btn-label">Browse the courses</span>
          </a>
          <a href="#pricing" className="btn">
            <span className="btn-label">See plans</span>
          </a>
        </div>
      </div>
      <div className="hero-visual" aria-hidden>
        <LogoMark />
      </div>
    </section>
  )
}

function LearnerHero({ user }: { user: User }) {
  return (
    <section className="hero hero-compact" aria-labelledby="hero-title">
      <div>
        <p className="eyebrow">
          <GraduationCapIcon weight="bold" aria-hidden />
          Learner
        </p>
        <h1 id="hero-title" className="hero-title">
          Welcome back, {user.full_name.split(' ')[0]}
        </h1>
        <p className="hero-lead">
          Everything is unlocked for you: every algorithm, your own input and parameters, bookmarks, exports and
          datasets.
        </p>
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
          <Link to={sections.LEARNER.base} className="btn btn-primary">
            <SquaresFourIcon weight="bold" aria-hidden />
            <span className="btn-label">My dashboard</span>
            <ArrowRightIcon weight="bold" aria-hidden />
          </Link>
          <a href="#courses" className="btn">
            <ArrowDownIcon weight="bold" aria-hidden />
            <span className="btn-label">Browse the courses</span>
          </a>
        </div>
      </div>
      <div className="hero-visual" aria-hidden>
        <LogoMark />
      </div>
    </section>
  )
}

function Courses({ guest }: { guest: boolean }) {
  return (
    <section id="courses" className="home-section" aria-labelledby="courses-title">
      <div className="home-section-head">
        <h2 id="courses-title">Five core courses</h2>
        <p>
          One consistent tool across the courses you take, instead of a different website for every topic.
          {guest && ' Guests can open a few basic algorithms in each course with preset values.'}
        </p>
      </div>
      <ul className="course-grid">
        {COURSES.map(({ code, name, icon: CourseIcon, visuals, topics }) => (
          <li key={code} className="course-card">
            <div className="course-card-head">
              <span className="course-icon">
                <CourseIcon weight="duotone" aria-hidden />
              </span>
              <div>
                <span className="course-code">{code}</span>
                <h3>{name}</h3>
              </div>
            </div>
            <ul className="course-topics">
              {topics.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <p className="course-visuals">Shown as: {visuals}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

function HowItWorks() {
  return (
    <section className="home-section" aria-labelledby="how-title">
      <div className="home-section-head">
        <h2 id="how-title">How it works</h2>
      </div>
      <ol className="steps">
        {STEPS.map(({ icon: StepIcon, title, text }, i) => (
          <li key={title} className="step">
            <span className="step-num" aria-hidden>
              {i + 1}
            </span>
            <StepIcon className="step-icon" weight="duotone" aria-hidden />
            <h3>{title}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

// Guests: what they get now vs. the paid plan. Accounts are paid only (no free tier).
function Pricing() {
  return (
    <section id="pricing" className="home-section" aria-labelledby="pricing-title">
      <div className="home-section-head">
        <h2 id="pricing-title">Guest access and plans</h2>
        <p>Look around for free as a guest. Full access needs a paid account.</p>
      </div>
      <div className="access-grid">
        <div className="access-card">
          <h3>
            <UserIcon weight="duotone" aria-hidden /> Guest
          </h3>
          <p className="plan-price">No account</p>
          <CheckList items={GUEST_ACCESS} />
          <p className="plan-locked">
            <LockSimpleIcon weight="bold" aria-hidden /> Custom input, most algorithms and account features are locked.
          </p>
        </div>
        <div className="access-card access-card-accent">
          <h3>
            <GraduationCapIcon weight="duotone" aria-hidden /> {PLAN.name}
          </h3>
          <p className="plan-price">{PLAN.price}</p>
          <CheckList items={PLAN.features} />
          <Link to="/signup" className="btn btn-primary btn-block plan-cta">
            <span className="btn-label">Get AlgoLens</span>
            <ArrowRightIcon weight="bold" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  )
}

function IncludedForLearner() {
  return (
    <section className="home-section" aria-labelledby="included-title">
      <div className="home-section-head">
        <h2 id="included-title">Included in your account</h2>
      </div>
      <div className="access-card access-card-accent">
        <CheckList items={PLAN.features} />
      </div>
    </section>
  )
}

// Home page for guests and learners: the same tour of AlgoLens, with the account's
// shortcuts and full access for learners, and the plan / sign-up path for guests.
function Landing({ user }: { user: User | null }) {
  const guest = !user

  return (
    <>
      {user ? <LearnerHero user={user} /> : <GuestHero />}

      {user && (
        <div className="home-section home-shortcuts">
          <QuickLinks section={sections.LEARNER} title="Your account" />
        </div>
      )}

      <Courses guest={guest} />
      <HowItWorks />

      {guest ? <Pricing /> : <IncludedForLearner />}

      {guest && (
        <section className="cta-band" aria-labelledby="cta-title">
          <div>
            <h2 id="cta-title">Ready to unlock every algorithm?</h2>
            <p>Get full access to all five courses, your own input and every account feature.</p>
          </div>
          <div className="hero-actions">
            <Link to="/signup" className="btn btn-primary">
              <span className="btn-label">Get AlgoLens</span>
              <ArrowRightIcon weight="bold" aria-hidden />
            </Link>
            <Link to="/login" className="btn">
              <SignInIcon weight="bold" aria-hidden />
              <span className="btn-label">Log in</span>
            </Link>
          </div>
        </section>
      )}
    </>
  )
}

export default Landing
