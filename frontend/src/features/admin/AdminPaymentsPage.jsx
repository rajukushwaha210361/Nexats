import { useEffect, useState } from 'react'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'
import { formatINR } from '../../utils/formatCurrency'
import { PAYMENT_BADGE, formatDateTime } from './adminUtils'

const FILTERS = [
  { id: 'pending_utr', label: 'Needs Review' },
  { id: 'pending', label: 'All Pending' },
  { id: 'verified', label: 'Verified' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'all', label: 'All' },
]

function AdminPaymentsPage() {
  const [filter, setFilter] = useState('pending_utr')
  const [refreshKey, setRefreshKey] = useState(0)
  const [enrollments, setEnrollments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')
  const [busyId, setBusyId] = useState('')

  useEffect(() => {
    let cancelled = false
    const params = {}
    if (filter === 'pending_utr') {
      params.paymentStatus = 'pending'
      params.hasUtr = 'true'
    } else if (filter !== 'all') {
      params.paymentStatus = filter
    }

    api
      .get(ENDPOINTS.admin.enrollments, { params })
      .then(({ data }) => {
        if (!cancelled) {
          setEnrollments(data.enrollments || [])
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.normalizedMessage || 'Failed to load payments queue.')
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
  }, [filter, refreshKey])

  const handleFilterChange = (nextFilter) => {
    setLoading(true)
    setFeedback('')
    setFilter(nextFilter)
  }

  const handleReview = async (id, action) => {
    setBusyId(id)
    setError('')
    setFeedback('')
    try {
      await api.patch(ENDPOINTS.admin.verifyPayment(id), { action })
      setFeedback(
        action === 'verify'
          ? 'Payment verified and enrollment confirmed.'
          : 'Payment marked as rejected.',
      )
      setRefreshKey((k) => k + 1)
    } catch (err) {
      setError(err.normalizedMessage || 'Failed to update payment status.')
    } finally {
      setBusyId('')
    }
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Payments Queue</h1>
        <p className="mt-1 text-sm text-slate-600">
          Review submitted 12-digit UPI UTR numbers and verify or reject payments.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => handleFilterChange(item.id)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
              filter === item.id
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {item.label}
          </button>
        ))}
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

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading payments...</div>
        ) : enrollments.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-800">No payments in this queue</p>
            <p className="mt-1 text-xs text-slate-500">
              Try switching filters to view other payment statuses.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Student</th>
                  <th className="px-5 py-3">Item</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">UTR Number</th>
                  <th className="px-5 py-3">Submitted</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {enrollments.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">{item.fullName}</p>
                      <p className="text-xs text-slate-500">{item.email}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-slate-800">{item.itemTitle}</p>
                      <p className="text-xs capitalize text-slate-500">{item.itemType}</p>
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {item.paymentMethod === 'free' || Number(item.amount) === 0 ? (
                        <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                          FREE
                        </span>
                      ) : (
                        formatINR(item.amount)
                      )}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-800">
                      {item.utrNumber || <span className="font-sans text-slate-400">Not submitted</span>}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {formatDateTime(item.paymentSubmittedAt || item.createdAt)}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${
                          PAYMENT_BADGE[item.paymentStatus] || PAYMENT_BADGE.pending
                        }`}
                      >
                        {item.paymentStatus}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-2">
                        {item.paymentStatus !== 'verified' && (
                          <button
                            type="button"
                            disabled={busyId === item._id}
                            onClick={() => handleReview(item._id, 'verify')}
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                          >
                            Verify
                          </button>
                        )}
                        {item.paymentStatus !== 'rejected' && (
                          <button
                            type="button"
                            disabled={busyId === item._id}
                            onClick={() => handleReview(item._id, 'reject')}
                            className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                          >
                            Reject
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}

export default AdminPaymentsPage
