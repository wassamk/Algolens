import { Link } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { sections } from '../navigation'

// Protected: administrators only (see App.tsx). Overview of the ADM-1..10 features.
function AdminDashboard() {
  const { user } = useAuth()
  const { base, title, items } = sections.ADMIN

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

export default AdminDashboard
