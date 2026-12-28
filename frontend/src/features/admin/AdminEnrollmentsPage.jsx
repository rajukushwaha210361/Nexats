import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'
import { formatINR } from '../../utils/formatCurrency'
import { ENROLLMENT_BADGE, PAYMENT_BADGE, formatDateOnly } from './adminUtils'

function AdminEnrollmentsPage() {
  const [enrollments, setEnrollments] = useState([])
  const [search, setSearch] = useState('')
  const [itemType, setItemType] = useState('')
  const [paymentStatus, setPaymentStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    const params = {}
    if (search.trim()) params.search = search.trim()
    if (itemType) params.itemType = itemType
    if (paymentStatus) params.paymentStatus = paymentStatus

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
          setError(err.normalizedMessage || 'Failed to load enrollments.')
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
  }, [search, itemType, paymentStatus])

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Students &amp; Enrollments
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Search and filter all internship registrations and product orders.
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row">
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setLoading(true)
            setSearch(e.target.value)
          }}
          placeholder="Search name, email, phone, item, or UTR..."
          className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        />
        <select
          value={itemType}
          onChange={(e) => {
            setLoading(true)
            setItemType(e.target.value)
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
        >
          <option value="">All Types</option>
          <option value="internship">Internships</option>
          <option value="product">Products / Notes</option>
        </select>
        <select
          value={paymentStatus}
          onChange={(e) => {
            setLoading(true)
            setPaymentStatus(e.target.value)
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
        >
          <option value="">All Payment Statuses</option>
          <option value="pending">Pending</option>
          <option value="verified">Verified</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading enrollments...</div>
        ) : enrollments.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No matching enrollments found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Student (Cert Name)</th>
                  <th className="px-5 py-3">Contact</th>
                  <th className="px-5 py-3">Selected Item</th>
                  <th className="px-5 py-3">Amount / UTR</th>
                  <th className="px-5 py-3">Payment</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3 text-right">Certificate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {enrollments.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{item.fullName}</p>
                      {item.portfolioUrl && (
                        <a
                          href={item.portfolioUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-medium text-indigo-600 hover:underline"
                        >
                          GitHub / Portfolio ↗
                        </a>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      <p>{item.email}</p>
                      <p className="text-slate-500">{item.phone}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-slate-800">{item.itemTitle}</p>
                      <p className="text-xs capitalize text-slate-500">{item.itemType}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      {item.paymentMethod === 'free' || Number(item.amount) === 0 ? (
                        <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                          FREE
                        </span>
                      ) : (
                        <>
                          <p className="font-semibold text-slate-900">{formatINR(item.amount)}</p>
                          <p className="font-mono text-xs text-slate-500">
                            {item.utrNumber || '—'}
                          </p>
                        </>
                      )}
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
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${
                          ENROLLMENT_BADGE[item.status] || ENROLLMENT_BADGE.pending
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {formatDateOnly(item.createdAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {item.itemType === 'internship' ? (
                        <div className="flex justify-end gap-1.5">
                          <Link
                            to={`/admin/certificates?enrollmentId=${item._id}`}
                            className="inline-flex rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                          >
                            Issue Cert
                          </Link>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">N/A</span>
                      )}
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

export default AdminEnrollmentsPage
