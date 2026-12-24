import { Link } from 'react-router-dom'

function NotFoundPage() {
  return (
    <section className="space-y-4">
      <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
        404
      </span>
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">Page Not Found</h1>
      <p className="max-w-xl text-slate-600">
        The page you are looking for does not exist or has been moved.
      </p>
      <div className="pt-2">
        <Link
          to="/"
          className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
        >
          Back to Home
        </Link>
      </div>
    </section>
  )
}

export default NotFoundPage
