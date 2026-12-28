import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Link } from 'react-router-dom'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'

const isValidHttpUrl = (value) => {
  if (!value) return false
  try {
    const parsed = new URL(value.trim())
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

const SUBMISSION_BADGE = {
  pending_review: 'bg-amber-50 text-amber-800 ring-amber-200',
  approved: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  changes_requested: 'bg-orange-50 text-orange-800 ring-orange-200',
}

const isValidLinkedInUrl = (value) => {
  if (!isValidHttpUrl(value)) return false
  try {
    const host = new URL(value.trim()).hostname.toLowerCase()
    return (
      host === 'linkedin.com' ||
      host.endsWith('.linkedin.com') ||
      host === 'lnkd.in' ||
      host.endsWith('.lnkd.in')
    )
  } catch {
    return false
  }
}

const normalizeLinkKey = (value) => {
  try {
    const parsed = new URL(String(value || '').trim())
    const cleanPath =
      parsed.pathname.length > 1 ? parsed.pathname.replace(/\/+$/, '') : parsed.pathname
    return `${parsed.protocol.toLowerCase()}//${parsed.hostname.toLowerCase()}${cleanPath}${parsed.search}`
  } catch {
    return String(value || '').trim().toLowerCase().replace(/\/+$/, '')
  }
}

export function FinalSubmissionForm({ workspace, onSubmitted }) {
  const durationWeeks = workspace.durationWeeks || 4
  const existing = workspace.finalSubmission
  const isLocked = existing?.status === 'approved'
  const adminNote = existing?.adminFeedback || existing?.feedback || ''

  const buildLinksFromExisting = () => {
    const initial = {}
    const existingMap = new Map(
      (existing?.weeklyLinks || []).map((w) => [w.weekNumber, w.linkedinUrl]),
    )
    for (let w = 1; w <= durationWeeks; w += 1) {
      initial[w] = existingMap.get(w) || ''
    }
    return initial
  }

  const [isEditing, setIsEditing] = useState(!existing)
  const [links, setLinks] = useState(buildLinksFromExisting)
  const [offerLetterPostUrl, setOfferLetterPostUrl] = useState(
    existing?.offerLetterPostUrl || existing?.liveDemoUrl || '',
  )
  const [githubUrl, setGithubUrl] = useState(existing?.githubUrl || '')
  const [notes, setNotes] = useState(existing?.notes || '')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const handleCancelEdit = () => {
    setLinks(buildLinksFromExisting())
    setOfferLetterPostUrl(existing?.offerLetterPostUrl || existing?.liveDemoUrl || '')
    setGithubUrl(existing?.githubUrl || '')
    setNotes(existing?.notes || '')
    setError('')
    setIsEditing(false)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    const cleanOfferUrl = offerLetterPostUrl.trim()
    if (!cleanOfferUrl || !isValidLinkedInUrl(cleanOfferUrl)) {
      const msg =
        'Please enter a valid Offer Letter LinkedIn Post Link (https://www.linkedin.com/... or https://lnkd.in/...).'
      setError(msg)
      toast.error(msg)
      return
    }

    const seenLinks = new Set([normalizeLinkKey(cleanOfferUrl)])
    const weeklyLinks = []
    for (let w = 1; w <= durationWeeks; w += 1) {
      const url = (links[w] || '').trim()
      if (!isValidHttpUrl(url)) {
        setError(`Week ${w}: Please enter a valid LinkedIn or web URL starting with https:// or http://.`)
        return
      }
      const key = normalizeLinkKey(url)
      if (seenLinks.has(key)) {
        const dupMsg =
          'You cannot use the same link for multiple tasks. Please submit a unique LinkedIn post link for this task.'
        setError(dupMsg)
        toast.error(dupMsg)
        return
      }
      seenLinks.add(key)
      weeklyLinks.push({ weekNumber: w, linkedinUrl: url })
    }

    if (githubUrl.trim() && !isValidHttpUrl(githubUrl)) {
      setError('Optional GitHub URL must start with https:// or http://.')
      return
    }

    setSubmitting(true)
    try {
      if (existing) {
        await api.put(ENDPOINTS.student.finalSubmission, {
          enrollmentId: workspace.enrollmentId,
          offerLetterPostUrl: cleanOfferUrl,
          weeklyLinks,
          githubUrl: githubUrl.trim(),
          notes: notes.trim(),
        })
      } else {
        await api.post(ENDPOINTS.student.finalSubmission, {
          enrollmentId: workspace.enrollmentId,
          offerLetterPostUrl: cleanOfferUrl,
          weeklyLinks,
          githubUrl: githubUrl.trim(),
          notes: notes.trim(),
        })
      }
      setIsEditing(false)
      onSubmitted(
        existing
          ? 'Proof links updated and submitted for review!'
          : 'Final LinkedIn submission sent for review!',
      )
    } catch (err) {
      const msg = err.normalizedMessage || 'Failed to submit LinkedIn links.'
      setError(msg)
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-4 rounded-2xl border border-indigo-200 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h3 className="text-lg font-bold text-slate-900">
            Final LinkedIn Proof Submission ({durationWeeks} Weeks)
          </h3>
          <p className="mt-1 text-xs text-slate-600">
            Complete each week&apos;s task, upload a post/video/image of your work on LinkedIn, and
            submit all {durationWeeks} LinkedIn post URLs below to unlock your certificate review.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {existing && (
            <span
              className={`inline-flex rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ring-1 ring-inset ${
                SUBMISSION_BADGE[existing.status] || SUBMISSION_BADGE.pending_review
              }`}
            >
              {existing.status === 'approved'
                ? 'Verified'
                : existing.status === 'changes_requested'
                  ? 'Needs Revision'
                  : 'Pending Review'}
            </span>
          )}
          {existing && !isLocked && !isEditing && (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
              </svg>
              Edit Submission
            </button>
          )}
        </div>
      </div>

      {existing?.status === 'changes_requested' && adminNote && (
        <div className="rounded-xl border border-orange-300 bg-orange-50 px-4 py-3 text-sm text-orange-950">
          <p className="font-bold">Correction Required — Reviewer Feedback:</p>
          <p className="mt-1">{adminNote}</p>
        </div>
      )}

      {existing?.status === 'pending_review' && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Your submission is currently <strong>Pending Review</strong>. You can still edit and update
          your proof links below until an evaluator approves your submission.
        </div>
      )}

      {existing?.status === 'approved' && workspace.certificate && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <div>
            <strong>Approved! Certificate Issued:</strong>{' '}
            <span className="font-mono font-bold">{workspace.certificate.certId}</span>
          </div>
          <Link
            to={`/verify/${encodeURIComponent(workspace.certificate.certId)}`}
            className="rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            View &amp; Verify Certificate →
          </Link>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {existing && !isEditing ? (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Submitted Proof Summary
            </p>
            {(existing.offerLetterPostUrl || existing.liveDemoUrl) && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs">
                <span className="font-semibold text-slate-700">Offer Letter LinkedIn Post</span>
                <a
                  href={existing.offerLetterPostUrl || existing.liveDemoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="truncate font-semibold text-indigo-600 hover:underline"
                >
                  {existing.offerLetterPostUrl || existing.liveDemoUrl} ↗
                </a>
              </div>
            )}
            <div className="grid gap-2 sm:grid-cols-2">
              {(existing.weeklyLinks || []).map((wk) => (
                <div
                  key={wk.weekNumber}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                >
                  <span className="font-semibold text-slate-700">Week {wk.weekNumber} Proof</span>
                  <a
                    href={wk.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="truncate font-semibold text-indigo-600 hover:underline"
                  >
                    View Post ↗
                  </a>
                </div>
              ))}
            </div>
            {existing.githubUrl && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
                <span className="font-semibold text-slate-700">GitHub Repository</span>
                <a
                  href={existing.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="truncate font-semibold text-indigo-600 hover:underline"
                >
                  {existing.githubUrl} ↗
                </a>
              </div>
            )}
            {existing.notes && (
              <p className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
                <strong>Notes:</strong> {existing.notes}
              </p>
            )}
          </div>

          {!isLocked && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                </svg>
                Edit Submission
              </button>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">
              Offer Letter LinkedIn Post Link <span className="text-red-500">*</span>
            </label>
            <input
              type="url"
              required
              disabled={isLocked}
              value={offerLetterPostUrl}
              onChange={(e) => setOfferLetterPostUrl(e.target.value)}
              placeholder="https://www.linkedin.com/posts/..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-600"
            />
            <p className="text-[11px] text-slate-500">
              Paste the LinkedIn post link where you shared your Nexa Technoservices Offer Letter.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {Array.from({ length: durationWeeks }, (_, i) => i + 1).map((weekNum) => (
              <div key={weekNum} className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Week {weekNum} LinkedIn Link *
                </label>
                <input
                  type="url"
                  required
                  disabled={isLocked}
                  value={links[weekNum] || ''}
                  onChange={(e) => setLinks((prev) => ({ ...prev, [weekNum]: e.target.value }))}
                  placeholder={`https://www.linkedin.com/posts/... (Week ${weekNum})`}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-600"
                />
              </div>
            ))}
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">
              GitHub Repository URL (Optional)
            </label>
            <input
              type="url"
              disabled={isLocked}
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="https://github.com/username/project"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-600"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">
              Short Notes (Optional)
            </label>
            <textarea
              rows={2}
              disabled={isLocked}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any highlights or notes for your reviewer..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
            />
          </div>

          {!isLocked && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {submitting
                  ? 'Saving...'
                  : existing
                    ? 'Save / Update Submission'
                    : 'Submit Final LinkedIn Proofs'}
              </button>
              {existing && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleCancelEdit}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-60"
                >
                  Cancel
                </button>
              )}
            </div>
          )}
        </form>
      )}
    </div>
  )
}

function MyTasksSection() {
  const [workspaces, setWorkspaces] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    api
      .get(ENDPOINTS.student.internshipWorkspace)
      .then(({ data }) => {
        if (!cancelled) {
          setWorkspaces(data.enrollments || [])
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.normalizedMessage || 'Failed to load internship tasks.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [refreshKey])

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          My Weekly Tasks &amp; LinkedIn Submission
        </h2>
        <p className="text-sm text-slate-600">
          Follow your Week 1 to Week N deliverables, share your work on LinkedIn, and submit your
          links for manual verification to unlock your certificate.
        </p>
      </div>

      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {success}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div key={n} className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : workspaces.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm text-slate-600">
            You don&apos;t have any active internship enrollments yet.
          </p>
          <Link
            to="/internships"
            className="mt-4 inline-flex rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Browse Internships
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          {workspaces.map((ws, idx) => (
            <div
              key={ws.enrollmentId}
              className="space-y-5 rounded-3xl border-2 border-slate-200 bg-slate-50/70 p-5 shadow-xs sm:p-6"
            >
              {/* Enrollment Number & Internship Header Card */}
              <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-full bg-slate-900 px-3 py-0.5 text-xs font-bold text-white">
                      Enrollment #{idx + 1}
                    </span>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                      {ws.internship?.categoryId?.name || ws.internship?.domain || 'Internship'}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                      {ws.durationWeeks} Weeks
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-700">
                      Status: {ws.status}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">{ws.internship?.title}</h3>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span>
                      Certificate Name: <strong className="text-slate-900">{ws.fullName}</strong>
                    </span>
                    <span>
                      Certificate ID:{' '}
                      <strong className="font-mono text-indigo-700">
                        {ws.certificate?.certId || 'Pending Issuance'}
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  {ws.certificateStatus === 'issued' && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const res = await api.get(ENDPOINTS.enrollments.certificate(ws.enrollmentId), {
                            responseType: 'blob',
                          });
                          const blobUrl = window.URL.createObjectURL(
                            new Blob([res.data], { type: 'application/pdf' }),
                          );
                          const link = document.createElement('a');
                          link.href = blobUrl;
                          const safeCert = (ws.certificate?.certId || String(ws.enrollmentId).slice(-6)).replace(
                            /[^a-zA-Z0-9_-]+/g,
                            '-',
                          );
                          link.download = `Nexa-Certificate-${safeCert}.pdf`;
                          document.body.appendChild(link);
                          link.click();
                          link.remove();
                          window.URL.revokeObjectURL(blobUrl);
                          toast.success('Certificate downloaded!');
                        } catch (err) {
                          toast.error(err.normalizedMessage || 'Could not download Certificate.');
                        }
                      }}
                      className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white transition hover:bg-indigo-700"
                    >
                      Download Certificate
                    </button>
                  )}
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                      ws.certificateStatus === 'issued'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {ws.certificateStatus === 'issued' ? 'Certificate Issued' : 'Certificate Locked'}
                  </span>
                </div>
              </div>

              {/* Payment Gate Check */}
              {!ws.paymentVerified ? (
                ws.paymentStatus === 'rejected' ? (
                  <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-900">
                    <strong>Payment Verification Rejected</strong> — Please contact support or
                    re-submit payment proof.
                  </div>
                ) : (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
                    <strong>Payment Verification Pending</strong> — Tasks and submission button will
                    unlock once your payment is verified.
                  </div>
                )
              ) : (
                <>
                  {/* LinkedIn Instruction Banner */}
                  <div className="rounded-2xl border border-sky-200 bg-sky-50/70 px-5 py-4 text-sm text-sky-950">
                    <strong>How to Unlock Your Certificate:</strong> Complete each week&apos;s tasks
                    below, upload a post, demo video, or screenshot of your work on{' '}
                    <strong>LinkedIn</strong>, and submit all {ws.durationWeeks} LinkedIn post URLs
                    in the Final Submission Form below.
                  </div>

                  {/* Week 1 to Week N Breakdown */}
                  <div className="grid gap-4 md:grid-cols-2">
                    {ws.weeks.map((week) => (
                      <article
                        key={week.weekNumber}
                        className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex rounded-full bg-indigo-600 px-2.5 py-0.5 text-xs font-bold text-white">
                            Week {week.weekNumber}
                          </span>
                          {week.timeManagement && (
                            <span className="text-[11px] font-medium text-slate-500">
                              {week.timeManagement}
                            </span>
                          )}
                        </div>

                        {week.isAssigned ? (
                          <>
                            <h4 className="mt-3 text-base font-bold text-slate-900">
                              {week.title || `Week ${week.weekNumber}`}
                            </h4>
                            {week.description && (
                              <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                                {week.description}
                              </p>
                            )}
                          </>
                        ) : (
                          <p className="mt-3 text-xs italic text-slate-500">
                            No task assigned for Week {week.weekNumber} yet.
                          </p>
                        )}

                        {week.todoItems?.length > 0 && (
                          <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                              To-Do Checklist
                            </p>
                            <ul className="space-y-1 text-xs text-slate-700">
                              {week.todoItems.map((todo, idx) => (
                                <li key={idx} className="flex items-start gap-2">
                                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                                  <span>{todo}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {week.resourceUrl && (
                          <a
                            href={week.resourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-3 inline-flex text-xs font-semibold text-indigo-600 hover:underline"
                          >
                            Reference Resource ↗
                          </a>
                        )}
                      </article>
                    ))}
                  </div>

                  {/* Dynamic Final LinkedIn Submission Form */}
                  <FinalSubmissionForm
                    key={`${ws.enrollmentId}-${ws.finalSubmission?.status || 'new'}-${ws.finalSubmission?.submittedAt || ''}`}
                    workspace={ws}
                    onSubmitted={(msg) => {
                      setSuccess(msg)
                      setRefreshKey((k) => k + 1)
                    }}
                  />
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

export default MyTasksSection
