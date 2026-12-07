import { GoogleLogoIcon } from '@phosphor-icons/react'
import { googleSignInUrl } from '../lib/api'

// A plain link: the browser leaves for Google and the backend sends it back to /auth/callback
// (or to /login#challenge=... when two-step login is on).
function GoogleButton() {
  return (
    <>
      <a href={googleSignInUrl} className="btn btn-block">
        <GoogleLogoIcon weight="bold" aria-hidden />
        <span className="btn-label">Continue with Google</span>
      </a>
      <p className="auth-divider"><span>or</span></p>
    </>
  )
}

export default GoogleButton
