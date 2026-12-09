import { steps } from '../../content/home'
import { InputScene, PickScene, StepScene } from './howItWorks/Scenes'
import { SectionHeading } from './SectionHeading'

// One animated mock screen per step, in the order of `steps`.
const scenes = [PickScene, InputScene, StepScene]

export function HowItWorks() {
  return (
    <section id="how-it-works" className="section section-tint" aria-labelledby="how-title">
      <div className="container-page flow [--flow-space:3rem]">
        <SectionHeading id="how-title" eyebrow="How it works" title="From textbook to timeline in three steps" />
        <ol className="grid gap-x-(--gap-grid) gap-y-12 md:grid-cols-3">
          {steps.map((s, i) => {
            const Scene = scenes[i]
            return (
              <li key={s.title} className="flow [--flow-space:0.75rem]">
                {Scene && (
                  <div className="mb-6">
                    <Scene />
                  </div>
                )}
                <span className="font-mono text-small text-subtle">{String(i + 1).padStart(2, '0')}</span>
                <h3 className="text-h3">{s.title}</h3>
                <p className="text-muted measure">{s.body}</p>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
