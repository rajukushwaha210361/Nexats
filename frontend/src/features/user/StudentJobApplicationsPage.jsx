import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Briefcase, ExternalLink } from 'lucide-react'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'

const STATUS_STYLE = {
  applied: 'bg-slate-100 text-slate-700',
  shortlisted: 'bg-indigo-100 text-indigo-800',
  interview: 'bg-amber-100 text-amber-800',
  hired: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-red-100 text-red-700',
}

function StudentJobApplicationsPage() {
  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    api
      .get(ENDPOINTS.careers.myApplications)
      .then(({ data }) => {
        if (!cancelled) setApplications(data.applications || [])
      })
      .catch((err) => {
        if (!cancelled) toast.error(err.normalizedMessage || 'Failed to load your job applications.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            My Job Applications
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track the status of your career applications at Nexa Technoservices.
          </p>
        </div>
        <Link
          to="/careers"
          className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          Browse Open Roles
        </Link>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : applications.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          <Briefcase className="mx-auto mb-2 h-8 w-8 text-slate-300" />
          You haven&apos;t applied to any roles yet.{' '}
          <Link to="/careers" className="font-semibold text-indigo-600 hover:underline">
            Explore Careers →
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {applications.map((app) => (
            <article
              key={app._id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="space-y-1">
                <h2 className="text-base font-bold text-slate-900">
                  {app.jobId?.title || 'Role Removed'}
                </h2>
                <p className="text-xs text-slate-500">
                  {app.jobId?.department || 'General'} • {app.jobId?.jobType || 'Full-Time'} •{' '}
                  {app.jobId?.location || 'Remote'}
                </p>
                <p className="text-xs text-slate-400">
                  Applied on {new Date(app.createdAt).toLocaleDateString()}
                </p>
                {app.candidateMessage && (
                  <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
                    {app.candidateMessage}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-3">
                <a
                  href={app.resumeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Resume <ExternalLink className="h-3 w-3" />
                </a>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                    STATUS_STYLE[app.status] || STATUS_STYLE.applied
                  }`}
                >
                  {app.status}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export default StudentJobApplicationsPage
