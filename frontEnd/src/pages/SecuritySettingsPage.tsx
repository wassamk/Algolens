import { KeyRound, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { readError } from '../components/auth/formHelpers'
import { forgotPassword, resendVerification } from '../lib/auth'
import type { PublicUser } from '../lib/auth'
import { useAuthStore } from '../stores/authStore'

/*
 * /settings/security (signed in only, guarded by RequireAuth): how the account signs in, and a note on two-step
 * login, which is always on (SEC): every login is finished with a code e-mailed to the account.
 */
export function SecuritySettingsPage() {
  const user = useAuthStore((s) => s.user)

  useEffect(() => {
    document.title = 'Security · AlgoLens'
  }, [])

  // RequireAuth (App.tsx) only renders this page for a signed-in user.
  if (!user) return null

  return (
    <main id="main" className="section">
      <div className="container-prose flex flex-col gap-8">
        <header className="flow [--flow-space:0.5rem]">
          <p className="eyebrow">Account</p>
          <h1>Security</h1>
          <p className="lead">How you sign in to AlgoLens, and the extra check at every login.</p>
        </header>
        <SignInMethods user={user} />
        <TwoFactorPanel user={user} />
      </div>
    </main>
  )
}

function Panel({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-box border border-hairline bg-base-100 p-6">
      <h2 className="mb-4 flex items-center gap-2.5 text-h4">
        {icon}
        {title}
      </h2>
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  )
}

function Row({ label, value, action }: { label: string; value: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4 last:border-0 last:pb-0">
      <div>
        <p className="text-small font-medium">{label}</p>
        <p className="text-small text-muted">{value}</p>
      </div>
      {action}
    </div>
  )
}

function SignInMethods({ user }: { user: PublicUser }) {
  const [busy, setBusy] = useState<'reset' | 'verify'>()

  // Password changes and first passwords go through the e-mailed reset link (UAM-9).
  async function sendReset() {
    setBusy('reset')
    try {
      toast.success((await forgotPassword(user.email)).message)
    } catch (err) {
      toast.error(readError(err).form ?? 'Could not send the e-mail.')
    } finally {
      setBusy(undefined)
    }
  }

  async function sendVerification() {
    setBusy('verify')
    try {
      toast.success((await resendVerification(user.email)).message)
    } catch (err) {
      toast.error(readError(err).form ?? 'Could not send the e-mail.')
    } finally {
      setBusy(undefined)
    }
  }

  const button = (kind: 'reset' | 'verify', label: string, onClick: () => Promise<void>) => (
    <button type="button" className="btn btn-sm btn-line" onClick={() => void onClick()} disabled={!!busy} aria-busy={busy === kind}>
      {busy === kind && <span className="loading loading-spinner loading-xs" aria-hidden="true" />}
      {label}
    </button>
  )

  return (
    <Panel icon={<KeyRound className="size-5" aria-hidden="true" />} title="Sign-in methods">
      <Row
        label="E-mail"
        value={
          <>
            <span className="break-all">{user.email}</span> · {user.is_verified ? 'verified' : 'not verified'}
          </>
        }
        action={!user.is_verified && button('verify', 'Resend verification link', sendVerification)}
      />
      <Row
        label="Password"
        value={user.has_password ? 'Set' : 'Not set — you sign in with Google'}
        action={button('reset', user.has_password ? 'E-mail me a reset link' : 'Set a password', sendReset)}
      />
      <Row label="Google" value={user.google_linked ? 'Linked' : 'Not linked — log in with Google once to link it'} />
    </Panel>
  )
}

/** SEC: two-step login is mandatory, so this only explains it; there is nothing to switch off. */
function TwoFactorPanel({ user }: { user: PublicUser }) {
  return (
    <Panel icon={<ShieldCheck className="size-5" aria-hidden="true" />} title="Two-step login">
      <p className="flex items-center gap-2 text-small">
        <span className="badge badge-sm badge-success">Always on</span>
      </p>
      <p className="text-small text-muted">
        Every time you log in, with your password or with Google, we e-mail a 6-digit code to{' '}
        <strong className="font-medium break-all text-base-content">{user.email}</strong>. The code is valid for
        10 minutes and works once.
      </p>
    </Panel>
  )
}
