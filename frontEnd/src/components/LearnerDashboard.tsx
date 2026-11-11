import { Link } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { sections } from '../navigation'

// Protected: learners only (see App.tsx). Overview of the learner's dashboard items.
function LearnerDashboard() {
  const { user } = useAuth()
  const { base, title, items } = sections.LEARNER

  return (
    <section>
      <h2>{title}</h2>
      <p>Signed in as {user?.full_name} ({user?.email})</p>
      <ul>
        {items.map((item) => (
          <li key={item.path}>
            <Link to={`${base}/${item.path}`}>{item.label}</Link>: {item.description}
          </li>
        ))}
      </ul>
    </section>
  )
}

export default LearnerDashboard
