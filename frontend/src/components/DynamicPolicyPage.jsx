import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../services/api'
import { ENDPOINTS } from '../services/endpoints'

function DynamicPolicyPage({ slug, fallbackTitle = '' }) {
  const [page, setPage] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    api
      .get(ENDPOINTS.pages.bySlug(slug))
      .then(({ data }) => {
        if (!cancelled) setPage(data.page || null)
      })
      .catch((err) => {
        if (!cancelled) setError(err.normalizedMessage || 'Could not load page content.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [slug])

  if (loading) {
    return (
      <section className="mx-auto max-w-4xl space-y-6">
        <div className="animate-pulse space-y-4 rounded-2xl border border-slate-200 bg-white p-8">
          <div className="h-5 w-28 rounded-full bg-slate-200" />
          <div className="h-9 w-2/3 rounded bg-slate-200" />
          <div className="h-4 w-full rounded bg-slate-100" />
          <div className="h-4 w-5/6 rounded bg-slate-100" />
        </div>
      </section>
    )
  }

  if (error || !page) {
    return (
      <section className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-2xl font-bold text-slate-900">{fallbackTitle || 'Page Unavailable'}</h1>
        <p className="mt-2 text-sm text-slate-600">{error || 'Content could not be loaded.'}</p>
        <Link to="/" className="mt-4 inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">
          Back to Home
        </Link>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-4xl space-y-8">
      <div className="space-y-3">
        {page.badge && (
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            {page.badge}
          </span>
        )}
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          {page.title}
        </h1>
        {page.subtitle && (
          <p className="text-base leading-relaxed text-slate-600 sm:text-lg">{page.subtitle}</p>
        )}
      </div>

      <div className="space-y-5">
        {(page.sections || []).map((sec, idx) => (
          <article
            key={`${sec.heading}-${idx}`}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <h2 className="text-lg font-bold text-slate-900">{sec.heading}</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
              {sec.body}
            </p>
          </article>
        ))}
      </div>
    </section>
  )
}

export default DynamicPolicyPage
