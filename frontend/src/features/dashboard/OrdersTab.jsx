import { useEffect, useState } from 'react'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'
import { formatINR } from '../../utils/formatCurrency'

const ORDER_BADGE = {
  paid: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  created: 'bg-slate-100 text-slate-600 ring-slate-200',
  failed: 'bg-red-50 text-red-700 ring-red-200',
}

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

function OrdersTab() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyKey, setBusyKey] = useState('')

  useEffect(() => {
    let cancelled = false
    api
      .get(ENDPOINTS.commerce.myOrders)
      .then(({ data }) => {
        if (!cancelled) {
          setOrders(data.orders || [])
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.normalizedMessage || 'Failed to load orders.')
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

  const handleDownloadInvoice = async (order) => {
    setBusyKey(`inv-${order._id}`)
    setError('')
    try {
      const response = await api.get(ENDPOINTS.commerce.invoice(order._id), {
        responseType: 'blob',
      })
      const fileName = `${order.invoice?.invoiceNumber || order.orderNumber}.pdf`
      triggerBlobDownload(response.data, fileName)
    } catch (err) {
      setError(err.normalizedMessage || 'Could not download invoice.')
    } finally {
      setBusyKey('')
    }
  }

  const handleDownloadProduct = async (productId) => {
    setBusyKey(`dl-${productId}`)
    setError('')
    try {
      const { data } = await api.get(ENDPOINTS.commerce.downloadLink(productId))
      const baseApi = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(
        /\/+$/,
        '',
      )
      window.open(`${baseApi}${data.downloadPath}`, '_blank', 'noopener,noreferrer')
    } catch (err) {
      setError(err.normalizedMessage || 'Could not generate download link.')
    } finally {
      setBusyKey('')
    }
  }

  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Orders, Invoices &amp; Downloads
        </h2>
        <p className="text-sm text-slate-600">
          View your payment history, download tax invoices, and access purchased PDFs via signed links.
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
      ) : orders.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No orders yet. Add an internship or study notes to your cart to get started.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const canInvoice = order.paymentStatus === 'paid'
            const canDownloadProducts = order.paymentStatus === 'paid'

            return (
              <article
                key={order._id}
                className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {order.orderNumber}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${
                          ORDER_BADGE[order.paymentStatus] || ORDER_BADGE.created
                        }`}
                      >
                        {order.paymentStatus.replace('_', ' ')}
                      </span>
                      {order.couponCode && (
                        <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-700">
                          Coupon: {order.couponCode}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {new Date(order.createdAt).toLocaleString('en-IN')}
                      {order.invoice?.invoiceNumber
                        ? ` • Invoice: ${order.invoice.invoiceNumber}`
                        : ''}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-xl font-bold text-slate-900">
                      {formatINR(order.totalAmount)}
                    </p>
                    {order.discountAmount > 0 && (
                      <p className="text-xs text-emerald-700">
                        Saved ₹{order.discountAmount.toLocaleString('en-IN')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-2 border-t border-slate-100 pt-3">
                  {order.items?.map((item) => (
                    <div
                      key={`${order._id}-${item.itemId}`}
                      className="flex flex-wrap items-center justify-between gap-2 text-sm"
                    >
                      <span className="text-slate-700">
                        {item.title}{' '}
                        <span className="text-xs capitalize text-slate-400">
                          ({item.itemType})
                        </span>
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="font-medium text-slate-900">
                          {formatINR(item.lineTotal)}
                        </span>
                        {item.itemType === 'product' && canDownloadProducts && (
                          <button
                            type="button"
                            disabled={busyKey === `dl-${item.itemId}`}
                            onClick={() => handleDownloadProduct(item.itemId)}
                            className="rounded-lg bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
                          >
                            {busyKey === `dl-${item.itemId}`
                              ? 'Signing...'
                              : 'Download PDF ↗'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  {canInvoice && (
                    <button
                      type="button"
                      disabled={busyKey === `inv-${order._id}`}
                      onClick={() => handleDownloadInvoice(order)}
                      className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                    >
                      {busyKey === `inv-${order._id}`
                        ? 'Preparing...'
                        : 'Download Invoice PDF'}
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

export default OrdersTab
