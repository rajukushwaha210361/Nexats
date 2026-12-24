import { useEffect, useState } from 'react'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'
import { formatINR } from '../../utils/formatCurrency'

const EXPENSE_CATS = ['hosting', 'marketing', 'domain', 'software', 'mentor_payout', 'tax', 'other']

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

function AdminReportsPage() {
  const [refreshKey, setRefreshKey] = useState(0)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState('')
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')
  const [expense, setExpense] = useState({ title: '', category: 'hosting', amount: '', note: '' })

  useEffect(() => {
    let cancelled = false
    api
      .get(ENDPOINTS.admin.analytics)
      .then((res) => {
        if (!cancelled) {
          setData(res.data.analytics)
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.normalizedMessage || 'Failed to load analytics.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [refreshKey])

  const handleExport = async (format) => {
    setExporting(format)
    setError('')
    try {
      const res = await api.get(ENDPOINTS.admin.analyticsExport(format), { responseType: 'blob' })
      triggerBlobDownload(res.data, `nexats-analytics.${format}`)
      setFeedback(`Exported ${format.toUpperCase()} report.`)
    } catch (err) {
      setError(err.normalizedMessage || 'Export failed.')
    } finally {
      setExporting('')
    }
  }

  const handleAddExpense = async (e) => {
    e.preventDefault()
    setError('')
    setFeedback('')
    try {
      await api.post(ENDPOINTS.admin.analyticsExpenses, {
        ...expense,
        amount: Number(expense.amount),
      })
      setExpense({ title: '', category: 'hosting', amount: '', note: '' })
      setFeedback('Expense recorded.')
      setRefreshKey((k) => k + 1)
    } catch (err) {
      setError(err.normalizedMessage || 'Failed to record expense.')
    }
  }

  const handleDeleteExpense = async (id) => {
    try {
      await api.delete(ENDPOINTS.admin.analyticsExpenseDetail(id))
      setRefreshKey((k) => k + 1)
    } catch (err) {
      setError(err.normalizedMessage || 'Failed to delete expense.')
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Analytics &amp; Financial Reports
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Revenue, refunds, operating expenses, net profit, conversion rate, and exports.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {['csv', 'xlsx', 'pdf'].map((fmt) => (
            <button
              key={fmt}
              type="button"
              disabled={Boolean(exporting)}
              onClick={() => handleExport(fmt)}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold uppercase text-slate-800 hover:bg-slate-100 disabled:opacity-60"
            >
              {exporting === fmt ? 'Exporting...' : `Export ${fmt}`}
            </button>
          ))}
        </div>
      </div>

      {feedback && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{feedback}</div>}
      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {loading ? (
        <div className="p-8 text-center text-sm text-slate-500">Loading analytics...</div>
      ) : data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { label: 'Total Revenue', val: data.totalRevenue > 0 ? formatINR(data.totalRevenue) : '₹0', tone: 'text-emerald-700' },
              { label: 'Refunds', val: data.totalRefunds > 0 ? formatINR(data.totalRefunds) : '₹0', tone: 'text-red-700' },
              { label: 'Expenses', val: data.totalExpenses > 0 ? formatINR(data.totalExpenses) : '₹0', tone: 'text-amber-700' },
              { label: 'Net Profit', val: `₹${Number(data.netProfit || 0).toLocaleString('en-IN')}`, tone: data.netProfit >= 0 ? 'text-indigo-700' : 'text-red-700' },
              { label: 'Conversion Rate', val: `${data.conversionRate}%`, tone: 'text-slate-900' },
            ].map((card) => (
              <div key={card.label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <p className="text-xs font-semibold uppercase text-slate-500">{card.label}</p>
                <p className={`mt-2 text-2xl font-bold ${card.tone}`}>{card.val}</p>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddExpense} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-base font-bold text-slate-900">Record Operating Expense</h2>
            <div className="grid gap-3 sm:grid-cols-4">
              <input required placeholder="Title (e.g., Render Pro)" value={expense.title} onChange={(e) => setExpense({ ...expense, title: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
              <select value={expense.category} onChange={(e) => setExpense({ ...expense, category: e.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs capitalize">
                {EXPENSE_CATS.map((c) => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
              </select>
              <input required type="number" min="0" placeholder="Amount (₹)" value={expense.amount} onChange={(e) => setExpense({ ...expense, amount: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
              <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700">+ Add Expense</button>
            </div>
          </form>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-100 px-5 py-3">
              <h2 className="text-sm font-bold text-slate-900">Expenses ({data.expenses?.length || 0})</h2>
            </div>
            {data.expenses?.length === 0 ? (
              <p className="p-8 text-center text-xs text-slate-500">No expenses logged yet.</p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Title</th>
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3">Amount</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {data.expenses.map((e) => (
                    <tr key={e._id}>
                      <td className="px-5 py-3 text-slate-500">{new Date(e.date).toLocaleDateString('en-IN')}</td>
                      <td className="px-5 py-3 font-medium text-slate-900">{e.title}</td>
                      <td className="px-5 py-3 capitalize">{e.category.replace('_', ' ')}</td>
                      <td className="px-5 py-3 font-semibold text-slate-900">{formatINR(e.amount)}</td>
                      <td className="px-5 py-3 text-right">
                        <button type="button" onClick={() => handleDeleteExpense(e._id)} className="font-semibold text-red-600 hover:underline">Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      ) : null}
    </section>
  )
}

export default AdminReportsPage
