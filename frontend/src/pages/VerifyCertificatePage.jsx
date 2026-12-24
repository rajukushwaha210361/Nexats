import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { BRAND_NAME, BRAND_SHORT_NAME, CERTIFICATE_PREFIX } from '../constants/brand'
import api from '../services/api'
import { ENDPOINTS } from '../services/endpoints'

const formatIssueDate = (value) => {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function VerifyCertificatePage() {
  const { certId: routeCertId } = useParams()
  const navigate = useNavigate()

  const normalizedRouteId = routeCertId ? decodeURIComponent(routeCertId).trim().toUpperCase() : ''
  const [queryDraft, setQueryDraft] = useState(null)
  const query = queryDraft !== null ? queryDraft : normalizedRouteId

  const [lookup, setLookup] = useState({ certId: '', certificate: null, error: '' })
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!normalizedRouteId) {
      return undefined
    }

    let cancelled = false

    api
      .get(ENDPOINTS.certificates.verify(normalizedRouteId))
      .then(({ data }) => {
        if (!cancelled) {
          setLookup({ certId: normalizedRouteId, certificate: data.certificate, error: '' })
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLookup({
            certId: normalizedRouteId,
            certificate: null,
            error: err.normalizedMessage || 'Certificate could not be verified.',
          })
        }
      })

    return () => {
      cancelled = true
    }
  }, [normalizedRouteId])

  const loading = Boolean(normalizedRouteId) && lookup.certId !== normalizedRouteId
  const certificate =
    normalizedRouteId && lookup.certId === normalizedRouteId ? lookup.certificate : null
  const error = normalizedRouteId && lookup.certId === normalizedRouteId ? lookup.error : ''

  const handleSearch = (e) => {
    e.preventDefault()
    const cleaned = query.trim().toUpperCase()
    if (!cleaned) return
    setQueryDraft(null)
    navigate(`/verify/${encodeURIComponent(cleaned)}`)
  }

  const handleCopyId = async () => {
    if (!certificate?.certId) return
    try {
      await navigator.clipboard.writeText(certificate.certId)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Ignore clipboard failures
    }
  }

  const isValid = certificate?.status === 'valid'

  return (
    <section className="mx-auto max-w-3xl space-y-8">
      <div className="space-y-3 text-center">
        <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          Official Credential Registry
        </span>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          Verify Certificate
        </h1>
        <p className="mx-auto max-w-xl text-slate-600">
          Enter a {BRAND_SHORT_NAME} Certificate ID (for example,{' '}
          <code className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-xs text-slate-800">
            {CERTIFICATE_PREFIX}2026-0001
          </code>
          ) to confirm its authenticity instantly.
        </p>
      </div>

      <form
        onSubmit={handleSearch}
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row"
      >
        <label htmlFor="cert-search" className="sr-only">
          Certificate ID
        </label>
        <input
          id="cert-search"
          type="text"
          value={query}
          onChange={(e) => setQueryDraft(e.target.value.toUpperCase())}
          placeholder="Enter Certificate ID (e.g., NX-2026-0001)"
          className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-mono text-sm tracking-wide text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
        />
        <button
          type="submit"
          disabled={!query.trim()}
          className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Verify
        </button>
      </form>

      {loading && (
        <div className="animate-pulse rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="h-6 w-32 rounded-full bg-slate-200" />
          <div className="mt-6 h-9 w-2/3 rounded bg-slate-200" />
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="h-16 rounded-xl bg-slate-100" />
            <div className="h-16 rounded-xl bg-slate-100" />
          </div>
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <h2 className="mt-4 text-xl font-bold text-slate-900">Certificate Not Found</h2>
          <p className="mt-2 text-sm text-slate-600">{error}</p>
          <p className="mt-3 text-xs text-slate-500">
            Double-check the spelling and hyphens in the Certificate ID and try again.
          </p>
        </div>
      )}

      {!loading && certificate && (
        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md">
          <div
            className={`flex flex-wrap items-center justify-between gap-3 px-6 py-4 ${
              isValid
                ? 'border-b border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-b border-red-200 bg-red-50 text-red-900'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {isValid ? (
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-white">
                  <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path
                      fillRule="evenodd"
                      d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
                      clipRule="evenodd"
                    />
                  </svg>
                </span>
              ) : (
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-red-600 text-white">
                  <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path
                      fillRule="evenodd"
                      d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                      clipRule="evenodd"
                    />
                  </svg>
                </span>
              )}
              <div>
                <p className="text-sm font-bold">
                  {isValid ? 'Verified Authentic Credential' : 'Certificate Revoked'}
                </p>
                <p className="text-xs opacity-80">
                  {isValid
                    ? `This certificate was officially issued by ${BRAND_NAME}.`
                    : 'This certificate is no longer valid.'}
                </p>
              </div>
            </div>

            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${
                isValid
                  ? 'bg-emerald-600 text-white'
                  : 'bg-red-600 text-white'
              }`}
            >
              {certificate.status}
            </span>
          </div>

          <div className="grid gap-8 p-6 sm:grid-cols-[1fr_auto] sm:p-8">
            <div className="space-y-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">
                  Issued To
                </p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  {certificate.studentName}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Successfully completed{' '}
                  <strong className="font-semibold text-slate-900">
                    {certificate.programTitle}
                  </strong>
                </p>
              </div>

              <dl className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Domain
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-slate-900">
                    {certificate.domain}
                  </dd>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Issue Date
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-slate-900">
                    {formatIssueDate(certificate.issueDate)}
                  </dd>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 sm:col-span-2">
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Certificate ID
                  </dt>
                  <dd className="mt-1 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-base font-bold tracking-wide text-slate-900">
                      {certificate.certId}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyId}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                    >
                      {copied ? 'Copied' : 'Copy ID'}
                    </button>
                  </dd>
                </div>
              </dl>

              {certificate.githubUrl && (
                <div>
                  <a
                    href={certificate.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                    </svg>
                    View GitHub Project
                  </a>
                </div>
              )}
            </div>

            {certificate.qrCodeDataUrl && (
              <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
                <img
                  src={certificate.qrCodeDataUrl}
                  alt={`Verification QR code for ${certificate.certId}`}
                  className="h-36 w-36 rounded-lg border border-slate-200 bg-white p-1.5"
                />
                <p className="mt-2.5 text-xs font-medium text-slate-600">Scan to verify</p>
                <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                  {certificate.certId}
                </p>
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 bg-slate-50 px-6 py-3 text-center text-xs text-slate-500">
            For privacy, personal contact details such as email and phone numbers are never shown
            on public verification pages.
          </div>
        </article>
      )}
    </section>
  )
}

export default VerifyCertificatePage
