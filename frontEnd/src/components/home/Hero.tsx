import { ArrowRight } from 'lucide-react'
import { useAuthStore } from '../../stores/authStore'
import { HeroBackdrop } from './HeroBackdrop'

export function Hero() {
  const status = useAuthStore((s) => s.status)

  return (
    <section id="top" className="relative isolate overflow-hidden">
      <HeroBackdrop />
      <div className="container-page grid min-h-[min(46rem,calc(100svh-var(--header-height)))] place-items-center py-(--space-section)">
        <div className="flow mx-auto max-w-3xl text-center [--flow-space:1.5rem]">
          <h1 className="display">Watch every step, not just the answer</h1>
          {/* Signed-in users already paid, so they get no pricing call to action. Until the session check
              finishes, the guest buttons hold the space invisibly, so neither version flashes on reload. */}
          <div className={`cluster justify-center pt-2 ${status === 'unknown' ? 'invisible' : ''}`}>
            {status === 'authenticated' ? (
              <a href="#courses" className="btn btn-lg btn-neutral">
                Browse algorithms <ArrowRight className="size-4" />
              </a>
            ) : (
              <>
                <a href="#pricing" className="btn btn-lg btn-neutral">
                  Start learning
                </a>
                <a href="#courses" className="btn btn-lg btn-line">
                  Browse algorithms <ArrowRight className="size-4" />
                </a>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
