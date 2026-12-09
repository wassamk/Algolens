import { quotes } from '../../content/home'
import { SectionHeading } from './SectionHeading'

const initials = (name: string) =>
  name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .replace(/[^A-Z]/g, '')

export function Testimonials() {
  return (
    <section className="section" aria-labelledby="quotes-title">
      <div className="container-page flow [--flow-space:3rem]">
        <SectionHeading id="quotes-title" eyebrow="From the lab" title="It finally makes sense" />
        <ul className="grid-auto [--grid-min:18rem]">
          {quotes.map((q) => (
            <li key={q.name}>
              <figure className="surface flex h-full flex-col gap-8 p-6 sm:p-8">
                <blockquote className="font-serif text-h4 leading-snug">“{q.body}”</blockquote>
                <figcaption className="mt-auto flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="grid size-10 place-items-center rounded-full bg-base-200 text-small font-semibold text-muted"
                  >
                    {initials(q.name)}
                  </span>
                  <span>
                    <span className="block text-small font-medium">{q.name}</span>
                    <span className="block text-caption text-muted">{q.role}</span>
                  </span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
