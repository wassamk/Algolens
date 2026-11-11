import type { NavItem } from '../navigation'

// Placeholder page for a dashboard item until its feature is built.
function SectionPage({ item }: { item: NavItem }) {
  return (
    <section>
      <h2>{item.label}</h2>
      <p>{item.description}</p>
      <p>Coming soon.</p>
    </section>
  )
}

export default SectionPage
