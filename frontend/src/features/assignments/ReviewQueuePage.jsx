import { useEffect, useState } from 'react'
import { useAuth } from '../../context/useAuth'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'
import WeeklyTasksManager from './WeeklyTasksManager'

const FINAL_STATUS_FILTERS = [
  { id: 'pending_review', label: 'Pending Review' },
  { id: 'changes_requested', label: 'Changes Requested' },
  { id: 'approved', label: 'Approved' },
  { id: 'all', label: 'All' },
]

const STATUS_BADGE = {
  pending_review: 'bg-amber-50 text-amber-800 ring-amber-200',
  approved: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  changes_requested: 'bg-orange-50 text-orange-800 ring-orange-200',
}

function FinalSubmissionCard({ submission, isAdmin, onActionDone }) {
  const [feedback, setFeedback] = useState(submission.adminFeedback || submission.feedback || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const offerPostLink = submission.offerLetterPostUrl || submission.liveDemoUrl || ''

  const handleApprove = async () => {
    setError('')
    setBusy(true)
    try {
      const url = isAdmin
        ? ENDPOINTS.assignments.approveFinal(submission._id)
        : ENDPOINTS.employee.approveFinal(submission._id)
      const { data } = await api.post(url)
      onActionDone(
        `Approved & issued certificate ${data.certificate?.certId || ''} for ${submission.studentId?.name || 'student'}.`,
      )
    } catch (err) {
      setError(err.normalizedMessage || 'Failed to approve & issue certificate.')
    } finally {
      setBusy(false)
    }
  }

  const handleRequestChanges = async () => {
    if (!feedback.trim()) {
      setError('Please enter a feedback message before requesting changes.')
      return
    }
    setError('')
    setBusy(true)
    try {
      const url = isAdmin
        ? ENDPOINTS.assignments.requestChangesFinal(submission._id)
        : ENDPOINTS.employee.requestChangesFinal(submission._id)
      await api.post(url, { feedback: feedback.trim() })
      onActionDone(
        `Requested changes for ${submission.studentId?.name || 'student'}. Student can now resubmit.`,
      )
    } catch (err) {
      setError(err.normalizedMessage || 'Failed to request changes.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
              {submission.internshipId?.title || 'Internship'}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
              {submission.internshipId?.durationWeeks || submission.weeklyLinks?.length || 4} Weeks
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
              Certificate: {submission.enrollmentId?.certificateStatus || 'locked'}
            </span>
          </div>
          <h3 className="mt-2 text-base font-bold text-slate-900">
            {submission.studentId?.name || submission.enrollmentId?.fullName || 'Student'}
          </h3>
          <p className="text-xs text-slate-500">{submission.studentId?.email}</p>
        </div>

        <span
          className={`inline-flex rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ring-1 ring-inset ${
            STATUS_BADGE[submission.status] || STATUS_BADGE.pending_review
          }`}
        >
          {submission.status === 'changes_requested'
            ? 'Needs Revision'
            : submission.status.replace('_', ' ')}
        </span>
      </div>

      {/* Clickable Proof Links (Offer Letter Post first, then Week 1..N & GitHub) */}
      <div className="space-y-2 rounded-xl bg-slate-50 p-4">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Submitted Proof Links
        </p>
        {offerPostLink && (
          <a
            href={offerPostLink}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs font-bold text-indigo-800 transition hover:bg-indigo-100"
          >
            <span>Offer Letter LinkedIn Post</span>
            <span aria-hidden="true">↗</span>
          </a>
        )}
        <div className="grid gap-2 sm:grid-cols-2">
          {(submission.weeklyLinks || []).map((wk) => (
            <a
              key={wk.weekNumber}
              href={wk.linkedinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 transition hover:border-indigo-300 hover:bg-indigo-50/50"
            >
              <span>Week {wk.weekNumber} LinkedIn Proof</span>
              <span aria-hidden="true">↗</span>
            </a>
          ))}
        </div>

        {submission.githubUrl && (
          <div className="flex flex-wrap gap-2 pt-2">
            <a
              href={submission.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:text-indigo-700"
            >
              GitHub Repo ↗
            </a>
          </div>
        )}

        {submission.notes && (
          <p className="pt-1 text-xs text-slate-600">
            <strong>Student Notes:</strong> {submission.notes}
          </p>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="space-y-3 border-t border-slate-100 pt-4">
        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-700">
            Feedback / Correction Note (required when requesting revision)
          </label>
          <input
            type="text"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="e.g., LinkedIn post link is broken, please share a public post link"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={busy || submission.status === 'approved'}
            onClick={handleApprove}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submission.status === 'approved'
              ? 'Certificate Issued ✓'
              : busy
                ? 'Processing...'
                : 'Approve & Issue Certificate'}
          </button>
          <button
            type="button"
            disabled={busy || submission.status === 'approved'}
            onClick={handleRequestChanges}
            className="rounded-lg border border-orange-300 bg-orange-50 px-4 py-2 text-xs font-semibold text-orange-800 transition hover:bg-orange-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Request Revision / Send Back for Correction
          </button>
        </div>
      </div>
    </article>
  )
}

function ReviewQueuePage() {
  const { isAdmin } = useAuth()
  const [tab, setTab] = useState('final') // 'final' | 'weekly-tasks'
  const [statusFilter, setStatusFilter] = useState('pending_review')
  const [search, setSearch] = useState('')
  const [submissions, setSubmissions] = useState([])
  const [programs, setPrograms] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    const queueUrl = isAdmin
      ? ENDPOINTS.assignments.finalSubmissions
      : ENDPOINTS.employee.finalSubmissions
    const programsUrl = isAdmin ? ENDPOINTS.internships.list : ENDPOINTS.employee.internships

    Promise.all([
      api.get(queueUrl, {
        params: {
          status: statusFilter,
          ...(search.trim() ? { search: search.trim() } : {}),
        },
      }),
      api.get(programsUrl, { params: { includeInactive: 'true' } }),
    ])
      .then(([subRes, progRes]) => {
        if (!cancelled) {
          setSubmissions(subRes.data.submissions || [])
          setPrograms(progRes.data.internships || [])
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.normalizedMessage || 'Failed to load verification queue.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [isAdmin, statusFilter, search, refreshKey])

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Task Verification &amp; Certificate Unlock
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Inspect student Week 1 to Week N LinkedIn submissions, approve to issue certificates, or
          configure weekly tasks.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab('final')}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
            tab === 'final'
              ? 'border-indigo-600 text-indigo-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Final LinkedIn Submissions
        </button>
        <button
          type="button"
          onClick={() => setTab('weekly-tasks')}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
            tab === 'weekly-tasks'
              ? 'border-indigo-600 text-indigo-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Add / Edit Weekly Tasks
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {tab === 'weekly-tasks' ? (
        <WeeklyTasksManager programs={programs} />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {FINAL_STATUS_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setLoading(true)
                    setStatusFilter(f.id)
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    statusFilter === f.id
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student or program..."
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2].map((n) => (
                <div key={n} className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white" />
              ))}
            </div>
          ) : submissions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              No submissions found for this filter.
            </div>
          ) : (
            <div className="space-y-4">
              {submissions.map((sub) => (
                <FinalSubmissionCard
                  key={sub._id}
                  submission={sub}
                  isAdmin={isAdmin}
                  onActionDone={(msg) => {
                    setFeedback(msg)
                    setRefreshKey((k) => k + 1)
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}

export default ReviewQueuePage
