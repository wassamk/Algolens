import { unsplash, unsplashSrcSet } from '../../content/home'
import { useAuthStore } from '../../stores/authStore'

const GROUP_PHOTO = 'photo-1522202176988-66273c2fd55f'

export function CallToAction() {
  // Signed-in users already have a paid account, so there is no pricing to point them at.
  // Until the session check finishes, the copy and buttons are hidden, so the guest version never flashes.
  const status = useAuthStore((s) => s.status)
  const signedIn = status === 'authenticated'
  const pending = status === 'unknown' ? 'invisible' : ''

  return (
    <section className="section pt-0" aria-labelledby="cta-title">
      <div className="container-page">
        <div className="grid overflow-hidden rounded-frame bg-neutral text-neutral-content md:grid-cols-2">
          <div className="flow flex flex-col justify-center p-8 [--flow-space:1.25rem] sm:p-12 lg:p-16">
            <h2 id="cta-title">Your next exam has algorithms in it. Get ahead of them.</h2>
            <p className={`text-lead opacity-75 measure ${pending}`}>
              {signedIn
                ? 'Every algorithm in the catalogue is open to you. Pick one and step through it.'
                : 'Start with the open algorithms today. Create an account when you want the rest.'}
            </p>
            <div className={`cluster pt-2 ${pending}`}>
              {signedIn ? (
                <a href="#courses" className="btn btn-lg border-0 bg-neutral-content text-neutral hover:opacity-90">
                  Browse algorithms
                </a>
              ) : (
                <>
                  <a href="#pricing" className="btn btn-lg border-0 bg-neutral-content text-neutral hover:opacity-90">
                    Get started
                  </a>
                  <a href="#courses" className="btn btn-lg btn-ghost text-neutral-content hover:bg-neutral-content/10">
                    Try an algorithm
                  </a>
                </>
              )}
            </div>
          </div>
          <img
            src={unsplash(GROUP_PHOTO, 1200)}
            srcSet={unsplashSrcSet(GROUP_PHOTO)}
            sizes="(width >= 48rem) 50vw, 100vw"
            alt="Three students working together on laptops around a table"
            loading="lazy"
            decoding="async"
            className="aspect-[4/3] size-full object-cover md:aspect-auto"
          />
        </div>
      </div>
    </section>
  )
}
