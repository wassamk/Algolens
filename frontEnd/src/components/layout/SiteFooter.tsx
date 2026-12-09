import { footerLinks } from '../../content/home'
import { useAuthStore } from '../../stores/authStore'
import { Logo } from './Logo'

const YEAR = new Date().getFullYear()

export function SiteFooter() {
  // The pricing section is not shown to signed-in (paid) users, so drop its link.
  const signedIn = useAuthStore((s) => s.status === 'authenticated')
  const columns = signedIn
    ? footerLinks.map((col) => ({ ...col, links: col.links.filter((l) => l.href !== '/#pricing') }))
    : footerLinks

  return (
    <footer className="border-t border-hairline">
      <div className="container-page section-sm grid gap-10 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="flow [--flow-space:1rem]">
          <Logo />
          <p className="text-small text-muted measure-narrow">
            Step-by-step visualisations for the algorithms in five core computer science courses.
          </p>
        </div>
        {columns.map((col) => (
          <nav key={col.heading} aria-label={col.heading} className="flow [--flow-space:0.75rem]">
            <h2 className="font-sans text-small font-semibold tracking-normal">{col.heading}</h2>
            <ul className="flow text-small [--flow-space:0.5rem]">
              {col.links.map((l) => (
                <li key={l.label}>
                  <a href={l.href} className="text-muted transition-colors hover:text-base-content">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="container-page">
        <div className="flex flex-col gap-2 border-t border-hairline py-6 text-caption text-subtle sm:flex-row sm:justify-between">
          <p>© {YEAR} AlgoLens. A final-year project.</p>
          <p>Photos from Unsplash.</p>
        </div>
      </div>
    </footer>
  )
}
