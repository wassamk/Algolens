import { Check } from 'lucide-react'
import { plans } from '../../content/home'
import { SectionHeading } from './SectionHeading'

export function Pricing() {
  return (
    <section id="pricing" className="section section-tint" aria-labelledby="pricing-title">
      <div className="container-content flow [--flow-space:3rem]">
        <SectionHeading id="pricing-title" eyebrow="Pricing" title="Try it free, then go all in" align="center">
          Explore as a guest. When you're ready for the whole course list, one plan covers everything.
        </SectionHeading>

        <ul className="mx-auto grid max-w-4xl gap-(--gap-grid) md:grid-cols-2">
          {plans.map((p) => (
            <li
              key={p.name}
              className={`flex flex-col gap-6 rounded-box border p-6 sm:p-8 ${
                p.featured ? 'border-base-content bg-base-100 shadow-raised' : 'border-hairline bg-base-100'
              }`}
            >
              <div className="flow [--flow-space:0.5rem]">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-sans text-body font-semibold tracking-normal">{p.name}</h3>
                  {p.featured && <span className="badge badge-sm badge-neutral">Full access</span>}
                </div>
                <p>
                  <span className="font-serif text-h1">{p.price}</span>
                  {p.period && <span className="ml-1 text-small text-muted">{p.period}</span>}
                </p>
                <p className="text-small text-muted">{p.description}</p>
              </div>
              <ul className="flow border-t border-hairline pt-6 text-small [--flow-space:0.75rem]">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0 text-secondary" aria-hidden="true" />
                    {f}
                  </li>
                ))}
              </ul>
              <a href={p.href} className={`btn mt-auto ${p.featured ? 'btn-neutral' : 'btn-line'}`}>
                {p.cta}
              </a>
            </li>
          ))}
        </ul>
        <p className="text-center text-caption text-subtle">Sample pricing. Final plans will be announced at launch.</p>
      </div>
    </section>
  )
}
