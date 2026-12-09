import { MailWarning } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { readError } from '../auth/formHelpers'
import { resendVerification } from '../../lib/auth'
import { useAuthStore } from '../../stores/authStore'

/**
 * Reminder for signed-in users whose e-mail is not verified yet (UAM-3, UAM-4).
 * Feedback, dataset uploads and two-step login need a verified address.
 */
export function VerifyBanner() {
  const user = useAuthStore((s) => s.user)
  const [busy, setBusy] = useState(false)
  if (!user || user.is_verified) return null

  async function resend() {
    if (!user) return
    setBusy(true)
    try {
      toast.success((await resendVerification(user.email)).message)
    } catch (err) {
      toast.error(readError(err).form ?? 'Could not send the e-mail.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div role="status" className="border-b border-warning/30 bg-warning/10">
      <div className="container-page flex flex-wrap items-center justify-center gap-x-3 gap-y-1 py-2 text-small">
        <MailWarning className="size-4 shrink-0 text-warning" aria-hidden="true" />
        <span>
          Please verify your e-mail. We sent a link to <strong className="font-medium break-all">{user.email}</strong>.
        </span>
        <button type="button" className="link-inline font-medium" onClick={resend} disabled={busy}>
          {busy ? 'Sending…' : 'Resend the link'}
        </button>
      </div>
    </div>
  )
}
