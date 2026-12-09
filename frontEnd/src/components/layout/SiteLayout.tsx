import { Outlet, ScrollRestoration } from 'react-router'
import { SessionWatcher } from '../auth/SessionWatcher'
import { SiteFooter } from './SiteFooter'
import { SiteHeader } from './SiteHeader'
import { VerifyBanner } from './VerifyBanner'

/** Shell shared by every page: skip link, header, the page (<main id="main">) and footer. */
export function SiteLayout() {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 btn btn-sm btn-neutral">
        Skip to content
      </a>
      <SiteHeader />
      <VerifyBanner />
      <Outlet />
      <SiteFooter />
      <ScrollRestoration />
      <SessionWatcher />
    </>
  )
}
