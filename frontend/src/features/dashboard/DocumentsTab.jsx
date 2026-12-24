import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BRAND_SHORT_NAME } from '../../constants/brand'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'

const triggerBlobDownload = (blob, filename) => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function DocumentsTab() {
  const [documents, setDocuments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyKey, setBusyKey] = useState('')

  useEffect(() => {
    let cancelled = false
    api
      .get(ENDPOINTS.documents.mine)
      .then(({ data }) => {
        if (!cancelled) {
          setDocuments(data.documents || [])
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.normalizedMessage || 'Failed to load documents.')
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
  }, [])

  const handleDownload = async (docItem) => {
    const key = `${docItem.enrollmentId}-offer`
    setBusyKey(key)
    setError('')
    try {
      const response = await api.get(
        ENDPOINTS.documents.offerLetter(docItem.enrollmentId),
        { responseType: 'blob' },
      )
      const shortId = String(docItem.enrollmentId).slice(-6)
      triggerBlobDownload(response.data, `${BRAND_SHORT_NAME}-Offer-Letter-${shortId}.pdf`)
    } catch (err) {
      setError(err.normalizedMessage || 'Could not download document.')
    } finally {
      setBusyKey('')
    }
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">Documents</h2>
        <p className="text-sm text-slate-600">
          Download your official Offer Letter upon internship enrollment.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : documents.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <h3 className="text-base font-semibold text-slate-900">No documents available yet</h3>
          <p className="mt-1 text-sm text-slate-500">
            Enroll in a virtual internship using your account email to unlock your Offer Letter.
          </p>
          <Link
            to="/internships"
            className="mt-4 inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Explore Internships
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {documents.map((docItem) => (
            <article
              key={docItem.enrollmentId}
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                    {docItem.domain}
                  </span>
                  <h3 className="mt-2 text-lg font-bold text-slate-900">
                    {docItem.programTitle}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Intern: {docItem.studentName} • Duration: {docItem.duration}
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-slate-700">
                  {docItem.enrollmentStatus}
                </span>
              </div>

              <div className="mt-5 border-t border-slate-100 pt-5">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div>
                    <p className="text-sm font-bold text-slate-900">Offer Letter (PDF)</p>
                    <p className="mt-1 text-xs text-slate-600">
                      Available immediately upon internship enrollment.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyKey === `${docItem.enrollmentId}-offer`}
                    onClick={() => handleDownload(docItem)}
                    className="w-fit rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {busyKey === `${docItem.enrollmentId}-offer`
                      ? 'Generating...'
                      : 'Download Offer Letter'}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export default DocumentsTab
