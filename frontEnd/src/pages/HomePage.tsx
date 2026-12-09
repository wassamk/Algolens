import { CallToAction } from '../components/home/CallToAction'
import { Courses } from '../components/home/Courses'
import { Faq } from '../components/home/Faq'
import { Features } from '../components/home/Features'
import { Hero } from '../components/home/Hero'
import { HowItWorks } from '../components/home/HowItWorks'
import { Pricing } from '../components/home/Pricing'
import { Testimonials } from '../components/home/Testimonials'
import { useHomeCatalogue } from '../components/home/useHomeCatalogue'
import { useAuthStore } from '../stores/authStore'

export function HomePage() {
  // Catalogue for the course explorer (courses, topics and algorithms).
  const catalogue = useHomeCatalogue()
  // Only paid accounts can sign in, so pricing is for guests only (and waits for the session check).
  const guest = useAuthStore((s) => s.status === 'guest')

  return (
    <main id="main">
        <Hero />
        <HowItWorks />
        <Courses catalogue={catalogue} />
        <Features />
        <Testimonials />
        {guest && <Pricing />}
        <Faq />
        <CallToAction />
    </main>
  )
}
