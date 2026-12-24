import { useEffect, useState } from 'react'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'
import { formatINR } from '../../utils/formatCurrency'

function AdminCommercePage() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    api
      .get(ENDPOINTS.commerce.adminOrders)
      .then(({ data }) => {
        if (!cancelled) {
          setOrders(data.orders || [])
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.normalizedMessage || 'Failed to load commerce data.')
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
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Gateway Orders</h1>
        <p className="mt-1 text-sm text-slate-600">
          Review gateway orders, payment statuses, and failure logs.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading orders...
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          {orders.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No gateway orders yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Order</th>
                    <th className="px-5 py-3">Customer</th>
                    <th className="px-5 py-3">Total</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Failures</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((order) => (
                    <tr key={order._id}>
                      <td className="px-5 py-3.5">
                        <p className="font-mono text-xs font-bold text-slate-900">
                          {order.orderNumber}
                        </p>
                        <p className="text-[11px] text-slate-400">{order.paymentProvider}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-900">{order.customerName}</p>
                        <p className="text-xs text-slate-500">{order.customerEmail}</p>
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-900">
                        {formatINR(order.totalAmount)}
                      </td>
                      <td className="px-5 py-3.5 text-xs font-semibold capitalize text-slate-700">
                        {order.paymentStatus.replace('_', ' ')}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {order.failureLogs?.length || 0} log(s)
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

export default AdminCommercePage
