import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'
import { useCheckout } from '../../context/useCheckout'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'
import { formatINR } from '../../utils/formatCurrency'

export function StudentInternshipsPage() {
  const { user } = useAuth()
  const [overview, setOverview] = useState(null)
  const [enrollments, setEnrollments] = useState([])
  const [loading, setLoading] = useState(true)
  const [downloadingId, setDownloadingId] = useState('')
  const [downloadingCertId, setDownloadingCertId] = useState('')

  const handleDownloadOfferLetter = async (enr) => {
    setDownloadingId(enr._id)
    try {
      const res = await api.get(ENDPOINTS.enrollments.offerLetter(enr._id), {
        responseType: 'blob',
      })
      const blobUrl = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
      const link = document.createElement('a')
      link.href = blobUrl
      const safeRef = (enr.offerRefId || enr._id.slice(-6)).replace(/[^a-zA-Z0-9_-]+/g, '-')
      link.download = `Nexa-Offer-Letter-${safeRef}.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(blobUrl)
      toast.success('Offer Letter downloaded!')
    } catch (err) {
      toast.error(err.normalizedMessage || 'Could not download Offer Letter.')
    } finally {
      setDownloadingId('')
    }
  }

  const handleDownloadCertificate = async (enr) => {
    setDownloadingCertId(enr._id)
    try {
      const res = await api.get(ENDPOINTS.enrollments.certificate(enr._id), {
        responseType: 'blob',
      })
      const blobUrl = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
      const link = document.createElement('a')
      link.href = blobUrl
      link.download = `Nexa-Certificate-${enr._id.slice(-6)}.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(blobUrl)
      toast.success('Certificate downloaded!')
    } catch (err) {
      toast.error(err.normalizedMessage || 'Could not download Certificate.')
    } finally {
      setDownloadingCertId('')
    }
  }

  useEffect(() => {
    let cancelled = false
    Promise.allSettled([
      api.get(ENDPOINTS.student.overview),
      api.get(ENDPOINTS.student.enrollments),
    ])
      .then(([ovRes, enRes]) => {
        if (cancelled) return
        if (ovRes.status === 'fulfilled') setOverview(ovRes.value.data?.overview || null)
        if (enRes.status === 'fulfilled') setEnrollments(enRes.value.data?.enrollments || [])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const internships = enrollments.filter((e) => e.itemType === 'internship')

  return (
    <section className="space-y-6">
      <div>
        <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
          Student Panel
        </span>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          Welcome, {user?.name || 'Student'}
        </h1>
        <p className="text-sm text-slate-600">
          Track your enrolled virtual internships, tasks, notes, payments, and certificates.
        </p>
      </div>

      {overview && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            { label: 'Internships', value: overview.internshipsCount },
            { label: 'Paid Orders', value: overview.notesOrdersCount },
            { label: 'Certificates', value: overview.certificatesCount },
            { label: 'Support Tickets', value: overview.ticketsCount },
          ].map((stat) => (
            <div key={stat.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-medium text-slate-500">{stat.label}</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">{stat.value}</p>
            </div>
          ))}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading your internships...
        </div>
      ) : internships.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm text-slate-600">You have not enrolled in any internships yet.</p>
          <Link
            to="/internships"
            className="mt-4 inline-flex rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Explore Internships
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {internships.map((enr) => (
            <article key={enr._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-bold text-slate-900">{enr.itemTitle}</h2>
                  <p className="text-xs text-slate-500">
                    {enr.internship?.domain || 'Track'} • {enr.internship?.duration || 'Virtual'}
                  </p>
                </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {(enr.paymentMethod === 'free' || Number(enr.amount) === 0) && (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                        FREE
                      </span>
                    )}
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-indigo-700">
                      {enr.status}
                    </span>
                  </div>
              </div>
              <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-500">
                    Certificate:{' '}
                    <strong
                      className={`capitalize ${
                        enr.certificateStatus === 'issued' ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {enr.certificateStatus || 'locked'}
                    </strong>
                  </span>
                  {enr.paymentStatus === 'verified' ? (
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={downloadingId === enr._id}
                        onClick={() => handleDownloadOfferLetter(enr)}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {downloadingId === enr._id ? 'Preparing...' : 'Download Offer Letter'}
                      </button>
                      {enr.certificateStatus === 'issued' && (
                        <button
                          type="button"
                          disabled={downloadingCertId === enr._id}
                          onClick={() => handleDownloadCertificate(enr)}
                          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                        >
                          {downloadingCertId === enr._id ? 'Preparing...' : 'Download Certificate'}
                        </button>
                      )}
                      <Link
                        to={`/dashboard/internships/${enr._id}`}
                        className="font-semibold text-indigo-600 hover:underline"
                      >
                        Open Internship →
                      </Link>
                    </div>
                  ) : enr.paymentStatus === 'rejected' ? (
                    <span className="rounded-full bg-red-50 px-2.5 py-0.5 font-semibold text-red-700">
                      Payment Rejected
                    </span>
                  ) : (
                    <Link
                      to={`/dashboard/internships/${enr._id}`}
                      className="rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      Payment Verification Pending →
                    </Link>
                  )}
                </div>
                {enr.paymentStatus !== 'verified' && enr.paymentStatus !== 'rejected' && (
                  <p className="rounded-lg bg-amber-50/80 px-3 py-2 text-[11px] font-medium text-amber-900">
                    After payment verification, we will send you the offer letter.
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export function StudentNotesPage() {
  const { startBuyNow } = useCheckout()
  const [notes, setNotes] = useState([])
  const [loading, setLoading] = useState(true)
  const [pricingFilter, setPricingFilter] = useState('all')

  useEffect(() => {
    let cancelled = false
    api
      .get(ENDPOINTS.notes.list)
      .then(({ data }) => {
        if (!cancelled) setNotes(data.notes || [])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const filteredNotes = useMemo(() => {
    if (pricingFilter === 'free') return notes.filter((n) => n.isFree)
    if (pricingFilter === 'paid') return notes.filter((n) => !n.isFree)
    return notes
  }, [notes, pricingFilter])

  return (
    <section className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Notes &amp; Project Kits</h1>
          <p className="text-sm text-slate-600">
            Access free study notes immediately or purchase paid kits with payment verification.
          </p>
        </div>
        <div className="inline-flex w-fit rounded-xl border border-slate-200 bg-white p-1">
          {[
            { id: 'all', label: 'All' },
            { id: 'free', label: 'Free' },
            { id: 'paid', label: 'Paid' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPricingFilter(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                pricingFilter === tab.id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading...
        </div>
      ) : filteredNotes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm text-slate-600">No notes match this filter yet.</p>
          <Link
            to="/notes"
            className="mt-4 inline-flex rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Browse Notes Store
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredNotes.map((n) => (
            <article key={n._id} className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                      {n.category}
                    </span>
                    <h2 className="mt-2 font-bold text-slate-900">{n.title}</h2>
                  </div>
                  {n.isFree ? (
                    <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                      FREE
                    </span>
                  ) : (
                    <span className="text-sm font-bold text-slate-900">{formatINR(n.price)}</span>
                  )}
                </div>
                <p className="mt-2 line-clamp-2 text-xs text-slate-600">{n.description}</p>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3">
                {n.isFree ? (
                  <a
                    href={n.driveLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Get Free Notes
                  </a>
                ) : n.paymentStatus === 'verified' && n.driveLink ? (
                  <a
                    href={n.driveLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Open Drive Link
                  </a>
                ) : n.paymentStatus === 'pending' ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                    Payment Verification Pending — Drive link will unlock once verified.
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => startBuyNow(n, 'product')}
                    className="inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Buy Now
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export function StudentCertificatesPage() {
  const [certs, setCerts] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    api
      .get(ENDPOINTS.student.certificates)
      .then(({ data }) => {
        if (!cancelled) setCerts(data.certificates || [])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <section className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Certificates</h1>
        <p className="text-sm text-slate-600">Your issued QR-verified credentials and public verification links.</p>
      </div>
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading...</div>
      ) : certs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
          Certificates will appear here after your required internship tasks are approved.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {certs.map((c) => (
            <article key={c._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-xs font-bold text-indigo-600">{c.certId}</p>
                  <h2 className="mt-1 font-bold text-slate-900">{c.programTitle}</h2>
                  <p className="text-xs text-slate-500">{c.domain}</p>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${c.status === 'valid' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                  {c.status}
                </span>
              </div>
              <Link
                to={`/verify/${encodeURIComponent(c.certId)}`}
                className="mt-4 inline-flex text-xs font-semibold text-indigo-600 hover:underline"
              >
                Open Public Verification Page →
              </Link>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
