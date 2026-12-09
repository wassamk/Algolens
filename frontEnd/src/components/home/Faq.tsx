import { Plus } from 'lucide-react'
import { faqs } from '../../content/home'
import { SectionHeading } from './SectionHeading'

export function Faq() {
  return (
    <section id="faq" className="section" aria-labelledby="faq-title">
      <div className="container-page grid gap-10 md:grid-cols-[1fr_1.6fr] md:gap-16">
        <SectionHeading id="faq-title" eyebrow="FAQ" title="Questions, answered">
          Can't find what you need? Write to us from the contact page.
        </SectionHeading>

        {/* Native <details> elements sharing a name: one open at a time, keyboard accessible, no JS. */}
        <div className="border-t border-hairline">
          {faqs.map((f, i) => (
            <details key={f.q} name="faq" open={i === 0} className="group border-b border-hairline">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-lead font-medium [&::-webkit-details-marker]:hidden">
                {f.q}
                <Plus
                  className="size-5 shrink-0 text-muted transition-transform duration-300 group-open:rotate-45"
                  aria-hidden="true"
                />
              </summary>
              <p className="pb-6 text-muted measure">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
