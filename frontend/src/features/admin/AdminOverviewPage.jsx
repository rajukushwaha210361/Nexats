import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'
import { formatINR } from '../../utils/formatCurrency'
import { PAYMENT_BADGE, formatDateTime } from './adminUtils'

function StatCard({ label, value, subtext, accent = 'indigo' }) {
  const accentMap = {
    indigo: 'bg-indigo-50 text-indigo-700',
    amber: 'bg-amber-50 text-amber-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    slate: 'bg-slate-100 text-slate-700',
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${accentMap[accent]}`}>
        {label}
      </span>
      <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">{value}</p>
      {subtext && <p className="mt-1 text-xs text-slate-500">{subtext}</p>}
    </div>
  )
}

function AdminOverviewPage() {
  const location = useLocation()
  const notice = location.state?.notice || ''
  const [stats, setStats] = useState(null)
  const [recentEnrollments, setRecentEnrollments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    Promise.all([api.get(ENDPOINTS.admin.stats), api.get(ENDPOINTS.admin.enrollments)])
      .then(([statsRes, enrollRes]) => {
        if (!cancelled) {
          setStats(statsRes.data.stats)
          setRecentEnrollments((enrollRes.data.enrollments || []).slice(0, 5))
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.normalizedMessage || 'Failed to load admin overview.')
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

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Overview</h1>
          <p className="mt-1 text-sm text-slate-600">
            Live metrics for students, payments, revenue, and certificates.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/payments"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Review Payments
          </Link>
          <Link
            to="/admin/certificates"
            className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Issue Certificate
          </Link>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900"
        >
          {notice}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : stats ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Students"
              value={stats.totalStudents}
              subtext={`${stats.totalEnrollments} total enrollment(s)`}
              accent="indigo"
            />
            <StatCard
              label="Pending Payments"
              value={stats.pendingPayments}
              subtext={`${stats.pendingWithUtr || 0} with UTR submitted`}
              accent="amber"
            />
            <StatCard
              label="Verified Revenue"
              value={stats.verifiedRevenue > 0 ? formatINR(stats.verifiedRevenue) : '₹0'}
              subtext="Sum of verified payments"
              accent="emerald"
            />
            <StatCard
              label="Issued Certificates"
              value={stats.issuedCertificates}
              subtext={`${stats.revokedCertificates || 0} revoked`}
              accent="slate"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Link
              to="/admin/payments"
              className="rounded-xl border border-slate-200 bg-white p-5 transition hover:border-indigo-300"
            >
              <h2 className="text-sm font-semibold text-slate-900">Payments Queue</h2>
              <p className="mt-1 text-xs text-slate-600">
                Verify or reject manual UPI transactions using submitted 12-digit UTR numbers.
              </p>
            </Link>
            <Link
              to="/admin/catalog"
              className="rounded-xl border border-slate-200 bg-white p-5 transition hover:border-indigo-300"
            >
              <h2 className="text-sm font-semibold text-slate-900">Catalog Manager</h2>
              <p className="mt-1 text-xs text-slate-600">
                {stats.activeInternships} active internship(s) &amp; {stats.activeProducts} active
                product(s).
              </p>
            </Link>
            <Link
              to="/admin/certificates"
              className="rounded-xl border border-slate-200 bg-white p-5 transition hover:border-indigo-300"
            >
              <h2 className="text-sm font-semibold text-slate-900">Issue Certificates</h2>
              <p className="mt-1 text-xs text-slate-600">
                Generate unique IDs with QR codes, revoke, or reissue credentials.
              </p>
            </Link>
          </div>
        </>
      ) : null}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">Recent Enrollments</h2>
          <Link to="/admin/enrollments" className="text-xs font-semibold text-indigo-600 hover:underline">
            View all →
          </Link>
        </div>

        {recentEnrollments.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-slate-500">
            No enrollments recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Student</th>
                  <th className="px-5 py-3">Program / Product</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Payment</th>
                  <th className="px-5 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentEnrollments.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-900">{item.fullName}</p>
                      <p className="text-xs text-slate-500">{item.email}</p>
                    </td>
                    <td className="px-5 py-3 text-slate-700">{item.itemTitle}</td>
                    <td className="px-5 py-3 font-medium text-slate-900">
                      {formatINR(item.amount)}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${
                          PAYMENT_BADGE[item.paymentStatus] || PAYMENT_BADGE.pending
                        }`}
                      >
                        {item.paymentStatus}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-500">
                      {formatDateTime(item.createdAt)}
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

export default AdminOverviewPage
