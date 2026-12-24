import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'
import { formatINR } from '../../utils/formatCurrency'

const QUICK_FILTERS = [
  { id: 'all', label: 'All', params: {} },
  { id: 'internship', label: 'Internship', params: { itemType: 'internship' } },
  { id: 'notes', label: 'Notes', params: { itemType: 'notes' } },
  { id: 'pending', label: 'Payment Pending', params: { paymentStatus: 'pending' } },
  { id: 'verified', label: 'Payment Verified', params: { paymentStatus: 'verified' } },
  { id: 'not_delivered', label: 'Service Not Delivered', params: { deliveryStatus: 'undelivered' } },
]

const PAYMENT_BADGE = {
  verified: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  pending: 'bg-amber-50 text-amber-800 ring-amber-200',
  rejected: 'bg-red-50 text-red-700 ring-red-200',
}

function AdminStudentsReportPage() {
  const [rows, setRows] = useState([])
  const [summary, setSummary] = useState(null)
  const [activeFilter, setActiveFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)

  const getActiveParams = useCallback(() => {
    const found = QUICK_FILTERS.find((f) => f.id === activeFilter) || QUICK_FILTERS[0]
    return {
      ...found.params,
      ...(search.trim() ? { search: search.trim() } : {}),
    }
  }, [activeFilter, search])

  useEffect(() => {
    let cancelled = false
    api
      .get(ENDPOINTS.admin.studentsReport, { params: getActiveParams() })
      .then(({ data }) => {
        if (!cancelled) {
          setRows(data.rows || [])
          setSummary(data.summary || null)
        }
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error(err.normalizedMessage || 'Failed to load students & payments report.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [getActiveParams])

  const handleDownloadExcel = async () => {
    setExporting(true)
    try {
      const res = await api.get(ENDPOINTS.admin.studentsReportExport, {
        params: getActiveParams(),
        responseType: 'blob',
      })
      const blob = new Blob([res.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'nexa-students-report.xlsx'
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
      toast.success('Excel report downloaded!')
    } catch (err) {
      toast.error(err.normalizedMessage || 'Could not download Excel report.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Students &amp; Payments
          </h1>
          <p className="text-sm text-slate-600">
            Track student enrollments, paid notes, payment verification, and service delivery status.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadExcel}
          disabled={exporting}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
        >
          {exporting ? 'Exporting...' : 'Download Excel (.xlsx)'}
        </button>
      </div>

      {summary && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Total Students</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{summary.totalStudents}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Filtered Records</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{summary.totalRecords}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Verified Payments</p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">{summary.verifiedCount}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Service Not Delivered</p>
            <p className="mt-1 text-2xl font-bold text-amber-700">{summary.notDeliveredCount}</p>
          </div>
        </div>
      )}

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-1.5">
          {QUICK_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setActiveFilter(f.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                activeFilter === f.id
                  ? 'bg-slate-900 text-white'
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
          placeholder="Search student, email, mobile, or item..."
          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-indigo-500 sm:w-72"
        />
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading student records...</div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No student payment records match your current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Student Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Mobile Number</th>
                  <th className="px-4 py-3">Payment For</th>
                  <th className="px-4 py-3">Amount Paid</th>
                  <th className="px-4 py-3">Payment Status</th>
                  <th className="px-4 py-3">Service Delivered</th>
                  <th className="px-4 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => (
                  <tr key={`${row.recordType}-${row.id}`} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-medium text-slate-900">{row.name}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">{row.email}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">{row.phone || '-'}</td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                        {row.paymentFor}
                      </span>
                      <p className="mt-1 text-xs font-medium text-slate-800">{row.itemTitle}</p>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-900">
                      {formatINR(row.amount)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${
                          PAYMENT_BADGE[row.paymentStatus] || PAYMENT_BADGE.pending
                        }`}
                      >
                        {row.paymentStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                          row.serviceDelivered
                            ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                            : 'bg-slate-100 text-slate-600 ring-slate-200'
                        }`}
                      >
                        {row.serviceDelivered ? 'Delivered' : 'Undelivered'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500">
                      {row.createdAt ? new Date(row.createdAt).toLocaleDateString('en-IN') : '-'}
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

export default AdminStudentsReportPage
