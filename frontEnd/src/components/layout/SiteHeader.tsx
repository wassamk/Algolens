import { LogOut, Menu, ShieldCheck, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAuthStore } from '../../stores/authStore'
import { AccountMenu, Avatar } from './AccountMenu'
import { Logo } from './Logo'

const nav = [
  { label: 'Courses', href: '/#courses' },
  { label: 'How it works', href: '/#how-it-works' },
  { label: 'FAQ', href: '/#faq' },
]

export function SiteHeader() {
  const [open, setOpen] = useState(false)
  const status = useAuthStore((s) => s.status)
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)

  // Close the mobile menu on Escape, and when the viewport grows past md.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    const mq = window.matchMedia('(width >= 48rem)')
    const onMq = () => mq.matches && setOpen(false)
    window.addEventListener('keydown', onKey)
    mq.addEventListener('change', onMq)
    return () => {
      window.removeEventListener('keydown', onKey)
      mq.removeEventListener('change', onMq)
    }
  }, [open])

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-base-100/55 backdrop-blur-sm">
      <div className="container-page flex h-(--header-height) items-center justify-between gap-6">
        <Logo />

        <nav aria-label="Main" className="hidden items-center gap-0.5 md:flex">
          {nav.map((item) => (
            <a key={item.href} href={item.href} className="link-nav">
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {/* Until the session check finishes, reserve the space instead of guessing. */}
          {status === 'unknown' && <span className="skeleton hidden h-8 w-40 sm:block" aria-hidden="true" />}
          {status === 'guest' && (
            <>
              <a href="/login" className="btn btn-sm btn-ghost hidden sm:inline-flex">
                Log in
              </a>
              <a href="/#pricing" className="btn btn-sm btn-neutral hidden sm:inline-flex">
                Get started
              </a>
            </>
          )}
          {status === 'authenticated' && user && (
            <div className="hidden sm:block">
              <AccountMenu user={user} />
            </div>
          )}
          <button
            type="button"
            className="btn btn-sm btn-ghost btn-square md:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div id="mobile-menu" className="border-t border-hairline bg-base-100 md:hidden">
          <nav aria-label="Mobile" className="container-page flex flex-col py-3">
            {nav.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="border-b border-hairline py-3.5 text-lead last:border-0"
              >
                {item.label}
              </a>
            ))}
            {status === 'authenticated' && user ? (
              <div className="flex items-center gap-3 pt-4 pb-2">
                <Avatar user={user} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-small font-medium">{user.full_name}</p>
                  <p className="truncate text-caption text-muted">{user.email}</p>
                </div>
                <Link
                  to="/settings/security"
                  onClick={() => setOpen(false)}
                  className="btn btn-sm btn-ghost btn-square"
                  aria-label="Security settings"
                >
                  <ShieldCheck className="size-4" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  className="btn btn-sm btn-line"
                  onClick={() => {
                    setOpen(false)
                    void logout()
                  }}
                >
                  <LogOut className="size-4" aria-hidden="true" /> Log out
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-4 pb-2">
                <a href="/login" className="btn btn-line">
                  Log in
                </a>
                <a href="/#pricing" onClick={() => setOpen(false)} className="btn btn-neutral">
                  Get started
                </a>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  )
}
