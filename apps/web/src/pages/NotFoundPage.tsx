import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-lg p-12 text-center">
      <h1 className="text-xl font-semibold text-slate-900">Page not found</h1>
      <Link to="/" className="btn-secondary mt-6">Go home</Link>
    </div>
  )
}
