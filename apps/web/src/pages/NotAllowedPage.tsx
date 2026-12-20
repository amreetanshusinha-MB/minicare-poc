import { Link } from 'react-router'

export function NotAllowedPage() {
  return (
    <div className="card mx-auto max-w-lg p-8 text-center">
      <h1 className="text-xl font-semibold text-slate-900">Not allowed</h1>
      <p className="mt-2 text-sm text-slate-600">Your role doesn’t give you access to this page.</p>
      <Link to="/" className="btn-secondary mt-6">Go to my start page</Link>
    </div>
  )
}
