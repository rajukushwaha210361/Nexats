import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Link, useSearchParams } from 'react-router-dom'
import ConfirmModal from '../../components/ConfirmModal'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'
import { CERT_BADGE, formatDateOnly } from './adminUtils'

const EMPTY_FORM = {
  enrollmentId: '',
  studentName: '',
  domain: '',
  programTitle: '',
  issueDate: new Date().toISOString().slice(0, 10),
  githubUrl: '',
}

function AdminCertificatesPage() {
  const [searchParams] = useSearchParams()
  const preselectedEnrollmentId = searchParams.get('enrollmentId') || ''

  const [refreshKey, setRefreshKey] = useState(0)
  const [certificates, setCertificates] = useState([])
  const [selectedEnrollment, setSelectedEnrollment] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')
  const [busyId, setBusyId] = useState('')
  const [issuing, setIssuing] = useState(false)
  const [issuedResult, setIssuedResult] = useState(null)
  const [confirmAction, setConfirmAction] = useState(null) // { type: 'revoke'|'reissue'|'restore'|'delete', cert }

  const [form, setForm] = useState({
    ...EMPTY_FORM,
    enrollmentId: preselectedEnrollmentId,
  })

  useEffect(() => {
    let cancelled = false
    Promise.all([
      api.get(ENDPOINTS.admin.certificates),
      api.get(ENDPOINTS.admin.enrollments, { params: { itemType: 'internship' } }),
    ])
      .then(([certRes, enrollRes]) => {
        if (!cancelled) {
          const enrollList = enrollRes.data.enrollments || []
          setCertificates(certRes.data.certificates || [])
          if (preselectedEnrollmentId) {
            const match = enrollList.find((e) => e._id === preselectedEnrollmentId) || null
            setSelectedEnrollment(match)
            if (match) {
              const lockedName = match.certificateName || match.fullName || ''
              setForm((prev) => ({
                ...prev,
                enrollmentId: match._id,
                studentName: prev.studentName || lockedName,
                programTitle: prev.programTitle || match.itemTitle,
                domain: prev.domain || match.internship?.domain || '',
                githubUrl: prev.githubUrl || match.portfolioUrl || '',
              }))
            }
          } else {
            setSelectedEnrollment(null)
          }
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.normalizedMessage || 'Failed to load certificates.')
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [refreshKey, preselectedEnrollmentId])

  const handleClearLinkedEnrollment = () => {
    setSelectedEnrollment(null)
    setForm({ ...EMPTY_FORM, issueDate: new Date().toISOString().slice(0, 10) })
  }

  const handleIssue = async (e) => {
    e.preventDefault()
    setIssuing(true)
    setError('')
    setFeedback('')
    setIssuedResult(null)
    try {
      const payload = {
        studentName: form.studentName.trim(),
        domain: form.domain.trim(),
        programTitle: form.programTitle.trim(),
        issueDate: form.issueDate || undefined,
        githubUrl: form.githubUrl.trim(),
        ...(form.enrollmentId ? { enrollmentId: form.enrollmentId } : {}),
      }
      const { data } = await api.post(ENDPOINTS.admin.issueCertificate, payload)
      setIssuedResult(data)
      const msg = `Issued certificate ${data.certificate.certId} for ${data.certificate.studentName}.`
      setFeedback(msg)
      toast.success(msg)
      setForm({ ...EMPTY_FORM, issueDate: new Date().toISOString().slice(0, 10) })
      setRefreshKey((k) => k + 1)
    } catch (err) {
      const msg = err.normalizedMessage || 'Failed to issue certificate.'
      setError(msg)
      toast.error(msg)
    } finally {
      setIssuing(false)
    }
  }

  const executeConfirmAction = async () => {
    if (!confirmAction) return
    const { type, cert } = confirmAction
    setBusyId(cert._id)
    setError('')
    setFeedback('')
    try {
      if (type === 'revoke') {
        await api.post(ENDPOINTS.admin.revokeCertificate(cert._id))
        const msg = `Certificate ${cert.certId} revoked.`
        setFeedback(msg)
        toast.success(msg)
      } else if (type === 'reissue') {
        const { data } = await api.post(ENDPOINTS.admin.reissueCertificate(cert._id))
        setIssuedResult({ certificate: data.certificate, verifyUrl: data.verifyUrl })
        const msg = `Revoked ${cert.certId} and reissued as ${data.certificate.certId}.`
        setFeedback(msg)
        toast.success(msg)
      } else if (type === 'restore') {
        await api.post(ENDPOINTS.admin.restoreCertificate(cert._id))
        const msg = `Restored certificate ${cert.certId} to valid status.`
        setFeedback(msg)
        toast.success(msg)
      } else if (type === 'delete') {
        await api.delete(ENDPOINTS.admin.deleteCertificate(cert._id))
        const msg = `Deleted revoked certificate ${cert.certId} successfully.`
        setFeedback(msg)
        toast.success(msg)
      }
      setConfirmAction(null)
      setRefreshKey((k) => k + 1)
    } catch (err) {
      const msg = err.normalizedMessage || 'Action failed.'
      setError(msg)
      toast.error(msg)
    } finally {
      setBusyId('')
    }
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Certificates</h1>
        <p className="mt-1 text-sm text-slate-600">
          Issue verifiable certificates with QR codes, revoke invalid ones, or reissue fresh IDs.
        </p>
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

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <form
          onSubmit={handleIssue}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <h2 className="text-lg font-semibold text-slate-900">Issue New Certificate</h2>

          <input type="hidden" name="enrollmentId" value={form.enrollmentId} />

          {form.enrollmentId && selectedEnrollment ? (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                    Linked Internship Enrollment
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {selectedEnrollment.certificateName || selectedEnrollment.fullName} —{' '}
                    {selectedEnrollment.itemTitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleClearLinkedEnrollment}
                  className="rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                >
                  Switch to Manual Entry
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
              <strong>Manual Entry Mode:</strong> Enter the student and program details below, or
              click <strong>Issue Certificate</strong> directly from an enrollment row.
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Student Name *
              </label>
              <input
                type="text"
                required
                value={form.studentName}
                onChange={(e) => setForm({ ...form, studentName: e.target.value })}
                placeholder="Aarav Sharma"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Domain *</label>
              <input
                type="text"
                required
                value={form.domain}
                onChange={(e) => setForm({ ...form, domain: e.target.value })}
                placeholder="Web Development"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Program Title *
              </label>
              <input
                type="text"
                required
                value={form.programTitle}
                onChange={(e) => setForm({ ...form, programTitle: e.target.value })}
                placeholder="Full Stack Web Development Internship"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Issue Date</label>
              <input
                type="date"
                value={form.issueDate}
                onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              GitHub / Project URL (optional)
            </label>
            <input
              type="url"
              value={form.githubUrl}
              onChange={(e) => setForm({ ...form, githubUrl: e.target.value })}
              placeholder="https://github.com/username/project"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <button
            type="submit"
            disabled={issuing}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {issuing ? 'Generating Certificate & QR...' : 'Issue Certificate'}
          </button>
          <p className="text-xs text-slate-500">
            For linked internship enrollments, all <strong>required</strong> tasks must be
            approved in the Review Queue before a certificate can be issued.
          </p>
        </form>

        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-6 text-center shadow-xs">
          {issuedResult?.certificate ? (
            <div className="space-y-3">
              <span className="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                Latest Issued Credential
              </span>
              <p className="font-mono text-xl font-bold text-slate-900">
                {issuedResult.certificate.certId}
              </p>
              <p className="text-sm font-medium text-slate-700">
                {issuedResult.certificate.studentName}
              </p>
              {issuedResult.certificate.qrCodeDataUrl && (
                <img
                  src={issuedResult.certificate.qrCodeDataUrl}
                  alt={`QR code for ${issuedResult.certificate.certId}`}
                  className="mx-auto h-36 w-36 rounded-lg border border-slate-200 bg-white p-1.5"
                />
              )}
              <Link
                to={`/verify/${encodeURIComponent(issuedResult.certificate.certId)}`}
                className="inline-flex items-center justify-center rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                Open Public Verification Page ↗
              </Link>
            </div>
          ) : (
            <div className="space-y-2 text-slate-500">
              <p className="text-sm font-semibold text-slate-700">QR Preview</p>
              <p className="text-xs">
                Issue a certificate on the left to preview its generated ID and verification QR
                code here.
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Issued Certificates ({certificates.length})
          </h2>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading certificates...</div>
        ) : certificates.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No certificates issued yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Certificate ID</th>
                  <th className="px-5 py-3">Student</th>
                  <th className="px-5 py-3">Program / Domain</th>
                  <th className="px-5 py-3">Issued</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {certificates.map((cert) => (
                  <tr key={cert._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/verify/${encodeURIComponent(cert.certId)}`}
                        className="font-mono text-xs font-bold text-indigo-600 hover:underline"
                      >
                        {cert.certId}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5 font-medium text-slate-900">{cert.studentName}</td>
                    <td className="px-5 py-3.5">
                      <p className="text-slate-800">{cert.programTitle}</p>
                      <p className="text-xs text-slate-500">{cert.domain}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {formatDateOnly(cert.issueDate)}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${
                          CERT_BADGE[cert.status] || CERT_BADGE.valid
                        }`}
                      >
                        {cert.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-2">
                        {cert.status === 'valid' ? (
                          <button
                            type="button"
                            disabled={busyId === cert._id}
                            onClick={() => setConfirmAction({ type: 'revoke', cert })}
                            className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            Revoke
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={busyId === cert._id}
                              onClick={() => setConfirmAction({ type: 'restore', cert })}
                              className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                            >
                              Restore
                            </button>
                            <button
                              type="button"
                              disabled={busyId === cert._id}
                              onClick={() => setConfirmAction({ type: 'delete', cert })}
                              className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                            >
                              Delete
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          disabled={busyId === cert._id}
                          onClick={() => setConfirmAction({ type: 'reissue', cert })}
                          className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
                        >
                          Reissue
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <ConfirmModal
        open={Boolean(confirmAction)}
        variant={confirmAction?.type === 'revoke' || confirmAction?.type === 'delete' ? 'danger' : 'primary'}
        title={
          confirmAction?.type === 'revoke'
            ? `Revoke ${confirmAction.cert.certId}`
            : confirmAction?.type === 'restore'
              ? `Restore ${confirmAction?.cert.certId}`
              : confirmAction?.type === 'delete'
                ? `Delete Revoked ${confirmAction?.cert.certId}`
                : `Reissue ${confirmAction?.cert?.certId}`
        }
        message={
          confirmAction?.type === 'revoke'
            ? `Revoke certificate ${confirmAction.cert.certId} for ${confirmAction.cert.studentName}?`
            : confirmAction?.type === 'restore'
              ? `Restore certificate ${confirmAction?.cert.certId} back to valid status on the same ID?`
              : confirmAction?.type === 'delete'
                ? `Permanently delete revoked certificate ${confirmAction?.cert.certId}? You can then issue a fresh certificate for the same student/enrollment.`
                : `Reissue ${confirmAction?.cert?.certId}? This revokes the old ID and generates a new Certificate ID & QR code.`
        }
        confirmText={
          confirmAction?.type === 'revoke'
            ? 'Revoke'
            : confirmAction?.type === 'restore'
              ? 'Restore'
              : confirmAction?.type === 'delete'
                ? 'Delete'
                : 'Reissue'
        }
        loading={Boolean(busyId)}
        onCancel={() => setConfirmAction(null)}
        onConfirm={executeConfirmAction}
      />
    </section>
  )
}

export default AdminCertificatesPage
