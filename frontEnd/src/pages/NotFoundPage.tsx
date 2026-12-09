import { Link } from 'react-router'

export function NotFoundPage({ title = 'Page not found' }: { title?: string }) {
  return (
    <main id="main" className="section">
      <div className="container-prose flow [--flow-space:1rem]">
        <p className="eyebrow">404</p>
        <h1>{title}</h1>
        <p className="lead">The link may be wrong, or the page may not be built yet.</p>
        <div className="cluster pt-4">
          <Link to="/" className="btn btn-neutral">Back to home</Link>
          <a href="/#courses" className="btn btn-line">Browse the courses</a>
        </div>
      </div>
    </main>
  )
}
