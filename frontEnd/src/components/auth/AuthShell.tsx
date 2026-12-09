import { unsplash, unsplashSrcSet } from '../../content/home'
import { BrandPanel } from './BrandPanel'

// Mathematical diagrams on a blackboard (the same photo as the DAA course card).
const BACKGROUND_PHOTO = 'photo-1635070041078-e363dbe005cb'

/*
 * The card every auth page uses (/login, /signup, /verify-email, /reset-password):
 * the brand panel on one half, a title, a lead and the page's content on the other.
 * It sits outside SiteLayout on purpose: no header or footer, just the card.
 */
export function AuthShell({
  title,
  lead,
  children,
  footer,
}: {
  title: string
  lead: string
  children: React.ReactNode
  /** Centred line under the content, e.g. "Back to log in". */
  footer?: React.ReactNode
}) {
  return (
    <main
      id="main"
      className="relative isolate flex min-h-dvh items-center justify-center bg-base-200 px-(--gutter-page) py-[clamp(1.25rem,5vh,3.5rem)]"
    >
      {/* Background photo, washed out with the page colour so the card stays the focus. */}
      <img
        src={unsplash(BACKGROUND_PHOTO, 1600)}
        srcSet={unsplashSrcSet(BACKGROUND_PHOTO)}
        sizes="100vw"
        alt=""
        decoding="async"
        className="absolute inset-0 -z-10 size-full object-cover"
      />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-base-200/75 backdrop-blur-[2px]" />

      <div className="grid w-full max-w-4xl overflow-hidden rounded-frame border border-hairline bg-base-100 shadow-raised md:min-h-[36rem] md:grid-cols-2">
        <BrandPanel />

        <div className="flex flex-col justify-center p-8 sm:p-12">
          <div className="mx-auto flex w-full max-w-sm flex-col gap-7">
            <header className="flow [--flow-space:0.5rem]">
              <h1 className="text-h3">{title}</h1>
              <p className="text-small text-muted">{lead}</p>
            </header>
            {children}
            {footer && <p className="text-center text-small text-muted">{footer}</p>}
          </div>
        </div>
      </div>
    </main>
  )
}
