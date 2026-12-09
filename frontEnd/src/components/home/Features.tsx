import { Bookmark, Code, Download, Gauge, StepForward, Table, type LucideIcon } from 'lucide-react'
import { features, unsplash, unsplashSrcSet } from '../../content/home'
import { SectionHeading } from './SectionHeading'

const icons: Record<(typeof features)[number]['icon'], LucideIcon> = {
  StepForward,
  Code,
  Gauge,
  Table,
  Bookmark,
  Download,
}

const STUDY_PHOTO = 'photo-1531482615713-2afd69097998'

export function Features() {
  return (
    <section id="features" className="section" aria-labelledby="features-title">
      <div className="container-page flow [--flow-space:4rem]">
        <div className="grid-split gap-y-10 md:gap-x-16">
          <SectionHeading id="features-title" eyebrow="Built for studying" title="Made for revision, labs and the night before the exam">
            Go at your own pace, test your own edge cases, and keep what you learn. Every run is
            saved to your history.
          </SectionHeading>
          <figure className="overflow-hidden rounded-frame border border-hairline bg-base-300">
            <img
              src={unsplash(STUDY_PHOTO, 1200)}
              srcSet={unsplashSrcSet(STUDY_PHOTO)}
              sizes="(width >= 48rem) 50vw, 100vw"
              alt="Two students looking at code on a monitor in a computer lab"
              loading="lazy"
              decoding="async"
              className="aspect-[4/3] size-full object-cover"
            />
          </figure>
        </div>

        <ul className="grid gap-px overflow-hidden rounded-box border border-hairline bg-hairline sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => {
            const Icon = icons[f.icon]
            return (
              <li key={f.title} className="flow bg-base-100 p-6 sm:p-8 [--flow-space:0.75rem]">
                <Icon className="size-5 text-primary" aria-hidden="true" />
                <h3 className="font-sans text-body font-semibold tracking-normal">{f.title}</h3>
                <p className="text-small text-muted">{f.body}</p>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
