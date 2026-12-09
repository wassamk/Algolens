import { ChevronDown, LogOut, ShieldCheck } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { PublicUser } from '../../lib/auth'
import { useAuthStore } from '../../stores/authStore'

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')

export function Avatar({ user, className = '' }: { user: PublicUser; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`grid size-8 shrink-0 place-items-center rounded-full bg-neutral text-caption font-semibold text-neutral-content ${className}`}
    >
      {initials(user.full_name)}
    </span>
  )
}

/** Signed-in header control: avatar button with a small menu. Closes on Escape and on an outside click. */
export function AccountMenu({ user }: { user: PublicUser }) {
  const logout = useAuthStore((s) => s.logout)
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        className="btn btn-sm btn-ghost gap-2 pr-2 pl-1"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((o) => !o)}
      >
        <Avatar user={user} className="size-6" />
        <span className="max-w-32 truncate">{user.full_name.split(' ')[0]}</span>
        <ChevronDown className={`size-4 text-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Account"
          className="absolute right-0 mt-2 w-64 overflow-hidden rounded-box border border-hairline bg-base-100 shadow-overlay"
        >
          <div className="flex items-center gap-3 border-b border-hairline p-4">
            <Avatar user={user} />
            <div className="min-w-0">
              <p className="truncate text-small font-medium">{user.full_name}</p>
              <p className="truncate text-caption text-muted">{user.email}</p>
            </div>
          </div>
          <div className="p-1.5">
            <Link
              to="/settings/security"
              role="menuitem"
              className="btn btn-sm btn-ghost w-full justify-start font-normal"
              onClick={() => setOpen(false)}
            >
              <ShieldCheck className="size-4" aria-hidden="true" /> Security
            </Link>
            <button
              type="button"
              role="menuitem"
              className="btn btn-sm btn-ghost w-full justify-start font-normal"
              onClick={() => {
                setOpen(false)
                void logout()
              }}
            >
              <LogOut className="size-4" aria-hidden="true" /> Log out
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
