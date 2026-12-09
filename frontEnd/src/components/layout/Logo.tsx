import { Link } from 'react-router'

/** AlgoLens wordmark: a lens with three rising bars inside, a small sorting chart. */
export function Logo({ className = '' }: { className?: string }) {
  return (
    <Link to="/" className={`inline-flex items-center gap-2 ${className}`} aria-label="AlgoLens home">
      <svg viewBox="0 0 32 32" className="size-7 shrink-0" aria-hidden="true">
        <circle cx="14" cy="14" r="11" fill="none" stroke="currentColor" strokeWidth="2.25" />
        <line x1="22" y1="22" x2="29" y2="29" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" />
        <rect x="8.5" y="15" width="3" height="5" rx="1" className="fill-viz-idle" />
        <rect x="12.5" y="11.5" width="3" height="8.5" rx="1" className="fill-viz-compare" />
        <rect x="16.5" y="8" width="3" height="12" rx="1" className="fill-viz-done" />
      </svg>
      <span className="font-serif text-[1.375rem] leading-none font-medium tracking-tight">AlgoLens</span>
    </Link>
  )
}
