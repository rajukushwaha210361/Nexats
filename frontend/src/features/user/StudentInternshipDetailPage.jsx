import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Link, useNavigate, useParams } from 'react-router-dom'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'
import { FinalSubmissionForm } from '../assignments/MyTasksSection'

function StudentInternshipDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [workspace, setWorkspace] = useState(null)
  const [loading, setLoading] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)
  const [downloadingOffer, setDownloadingOffer] = useState(false)
  const [downloadingCert, setDownloadingCert] = useState(false)

  const handleDownloadOfferLetter = async () => {
    if (!workspace?.enrollmentId) return
    setDownloadingOffer(true)
    try {
      const res = await api.get(ENDPOINTS.enrollments.offerLetter(workspace.enrollmentId), {
        responseType: 'blob',
      })
      const blobUrl = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
      const link = document.createElement('a')
      link.href = blobUrl
      link.download = `Nexa-Offer-Letter-${String(workspace.enrollmentId).slice(-6)}.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(blobUrl)
      toast.success('Offer Letter downloaded!')
    } catch (err) {
      toast.error(err.normalizedMessage || 'Could not download Offer Letter.')
    } finally {
      setDownloadingOffer(false)
    }
  }

  const handleDownloadCertificate = async () => {
    if (!workspace?.enrollmentId) return
    setDownloadingCert(true)
    try {
      const res = await api.get(ENDPOINTS.enrollments.certificate(workspace.enrollmentId), {
        responseType: 'blob',
      })
      const blobUrl = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
      const link = document.createElement('a')
      link.href = blobUrl
      const safeCert = (workspace.certificate?.certId || String(workspace.enrollmentId).slice(-6)).replace(/[^a-zA-Z0-9_-]+/g, '-')
      link.download = `Nexa-Certificate-${safeCert}.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(blobUrl)
      toast.success('Certificate downloaded!')
    } catch (err) {
      toast.error(err.normalizedMessage || 'Could not download Certificate.')
    } finally {
      setDownloadingCert(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    api
      .get(ENDPOINTS.student.internshipDetail(id))
      .then(({ data }) => {
        if (!cancelled) {
          setWorkspace(data.workspace || null)
        }
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error(err.normalizedMessage || 'You are not authorized to view this internship.')
          navigate('/dashboard', { replace: true })
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id, refreshKey, navigate])

  if (loading) {
    return (
      <section className="space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading internship details...
        </div>
      </section>
    )
  }

  if (!workspace) {
    return null
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          ← Back to My Internships
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {workspace.paymentVerified && (
            <button
              type="button"
              disabled={downloadingOffer}
              onClick={handleDownloadOfferLetter}
              className="inline-flex items-center rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {downloadingOffer ? 'Preparing PDF...' : 'Download Offer Letter'}
            </button>
          )}
          {workspace.certificateStatus === 'issued' && (
            <button
              type="button"
              disabled={downloadingCert}
              onClick={handleDownloadCertificate}
              className="inline-flex items-center rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {downloadingCert ? 'Preparing PDF...' : 'Download Certificate'}
            </button>
          )}
          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${
              workspace.certificateStatus === 'issued'
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            {workspace.certificateStatus === 'issued' ? 'Certificate Issued' : 'Certificate Locked'}
          </span>
        </div>
      </div>

      {/* Single Internship Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
            {workspace.internship?.categoryId?.name || workspace.internship?.domain || 'Internship'}
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
            {workspace.durationWeeks} Weeks
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-slate-700">
            {workspace.status}
          </span>
        </div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
          {workspace.internship?.title}
        </h1>
        <p className="mt-1 text-xs text-slate-500">Certificate Name: {workspace.fullName}</p>
      </div>

      {/* Payment Verification Gate */}
      {!workspace.paymentVerified ? (
        workspace.paymentStatus === 'rejected' ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-900">
            <strong>Payment Verification Rejected</strong> — Please contact support or re-submit
            payment proof.
          </div>
        ) : (
          <div className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
            <p>
              <strong>Payment Verification Pending</strong> — Tasks and submission button will
              unlock once your payment is verified.
            </p>
            <p className="text-xs font-medium">
              After payment verification, we will send you the offer letter.
            </p>
          </div>
        )
      ) : (
        <>
          <div className="rounded-2xl border border-sky-200 bg-sky-50/70 px-5 py-4 text-sm text-sky-950">
            <strong>How to Unlock Your Certificate:</strong> Complete each week&apos;s tasks below,
            upload a post, demo video, or screenshot of your work on <strong>LinkedIn</strong>, and
            submit all {workspace.durationWeeks} LinkedIn post URLs in the Final Submission Form
            below.
          </div>

          {/* Week 1 to Week N Breakdown (ONLY this internship) */}
          <div className="grid gap-4 md:grid-cols-2">
            {workspace.weeks.map((week) => (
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
                    <h2 className="mt-3 text-base font-bold text-slate-900">
                      {week.title || `Week ${week.weekNumber}`}
                    </h2>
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

          <FinalSubmissionForm
            key={`${workspace.enrollmentId}-${workspace.finalSubmission?.status || 'new'}-${workspace.finalSubmission?.submittedAt || ''}`}
            workspace={workspace}
            onSubmitted={(msg) => {
              toast.success(msg)
              setRefreshKey((k) => k + 1)
            }}
          />
        </>
      )}
    </section>
  )
}

export default StudentInternshipDetailPage
