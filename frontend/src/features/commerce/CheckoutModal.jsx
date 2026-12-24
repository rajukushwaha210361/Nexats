import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BRAND_NAME } from '../../constants/brand'
import { useAuth } from '../../context/useAuth'
import { useCheckout } from '../../context/useCheckout'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'
import { formatINR } from '../../utils/formatCurrency'

const loadRazorpayScript = () =>
  new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true)
      return
    }
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })

function CheckoutModal() {
  const { user, isAdmin, isEmployee } = useAuth()
  const { checkoutState, closeCheckout } = useCheckout()

  const lineItems = useMemo(() => {
    if (!checkoutState?.item) return []
    const it = checkoutState.item
    const isInternship = checkoutState.itemType === 'internship'
    return [
      {
        itemType: checkoutState.itemType,
        itemId: it._id,
        title: it.title,
        price: isInternship ? it.fee : it.price,
      },
    ]
  }, [checkoutState])

  const [customerName, setCustomerName] = useState(user?.name || '')
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [pendingOrder, setPendingOrder] = useState(null)
  const [completedOrder, setCompletedOrder] = useState(null)

  if (!checkoutState) return null

  if (isAdmin || isEmployee) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        onClick={closeCheckout}
      >
        <div
          className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xl"
          onClick={(e) => e.stopPropagation()}
        >
          <span className="inline-flex rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
            Checkout Restricted
          </span>
          <h2 className="text-lg font-bold text-slate-900">
            Only student accounts can purchase or enroll.
          </h2>
          <p className="text-sm text-slate-600">
            {isAdmin
              ? 'Admin accounts cannot place orders.'
              : 'Employee accounts have view-only access and cannot place orders.'}
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={closeCheckout}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              Close
            </button>
            <Link
              to={isAdmin ? '/admin' : '/employee'}
              onClick={closeCheckout}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-600"
            >
              {isAdmin ? 'Manage in Admin' : 'Go to Employee Panel'}
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const baseSubtotal = lineItems.reduce((sum, i) => sum + Number(i.price || 0), 0)

  const handleStartPayment = async (e) => {
    e.preventDefault()
    setError('')
    if (!customerName.trim() || customerName.trim().length < 2) {
      setError('Please enter your exact full name as it should appear on certificates/invoices.')
      return
    }
    setBusy('pay')
    try {
      const payload = {
        mode: 'buy_now',
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        itemType: lineItems[0].itemType,
        itemId: lineItems[0].itemId,
      }
      const { data } = await api.post(ENDPOINTS.commerce.orders, payload)

      if (data.gatewayMode === 'free' || data.order.paymentStatus === 'paid') {
        setCompletedOrder(data)
        return
      }

      if (data.gatewayMode === 'sandbox_mock') {
        setPendingOrder(data.order)
        return
      }

      const loaded = await loadRazorpayScript()
      if (!loaded) {
        setError('Could not load Razorpay checkout script. Check your internet connection.')
        return
      }

      const options = {
        key: data.keyId,
        amount: Math.round(data.order.totalAmount * 100),
        currency: data.order.currency || 'INR',
        name: BRAND_NAME,
        description: data.order.items.map((i) => i.title).join(', '),
        order_id: data.order.gatewayOrderId,
        prefill: {
          name: customerName.trim(),
          email: user?.email || '',
          contact: customerPhone.trim(),
        },
        handler: async (response) => {
          try {
            const verifyRes = await api.post(
              ENDPOINTS.commerce.verifyOrder(data.order._id),
              response,
            )
            setCompletedOrder(verifyRes.data)
          } catch (verifyErr) {
            setError(verifyErr.normalizedMessage || 'Payment verification failed.')
          }
        },
      }
      const rzp = new window.Razorpay(options)
      rzp.on('payment.failed', async (failRes) => {
        const errInfo = failRes?.error || {}
        await api
          .post(ENDPOINTS.commerce.logFailure(data.order._id), {
            code: errInfo.code,
            description: errInfo.description,
            source: errInfo.source,
            reason: errInfo.reason,
          })
          .catch(() => {})
        setError(errInfo.description || 'Payment failed. Please try again.')
      })
      rzp.open()
    } catch (err) {
      setError(err.normalizedMessage || 'Could not initiate checkout.')
    } finally {
      setBusy('')
    }
  }

  const handleSandboxConfirm = async () => {
    if (!pendingOrder) return
    setBusy('mock')
    setError('')
    try {
      const { data } = await api.post(ENDPOINTS.commerce.verifyOrder(pendingOrder._id), {
        razorpay_payment_id: `mock_pay_${Date.now()}`,
      })
      setCompletedOrder(data)
      setPendingOrder(null)
    } catch (err) {
      setError(err.normalizedMessage || 'Sandbox verification failed.')
    } finally {
      setBusy('')
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Checkout"
      onClick={closeCheckout}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-slate-100 p-6">
          <div>
            <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
              Secure Checkout
            </span>
            <h2 className="mt-2 text-xl font-bold text-slate-900">
              {completedOrder ? 'Order Paid & Confirmed' : 'Complete Your Order'}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeCheckout}
            aria-label="Close checkout"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path
                fillRule="evenodd"
                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        </div>

        <div className="space-y-5 p-6">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {completedOrder ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                <p className="font-bold">Payment verified successfully!</p>
                <p className="mt-1">
                  Order <strong>{completedOrder.order.orderNumber}</strong> is now confirmed. Your
                  invoice and downloads are available inside your dashboard.
                </p>
              </div>
              <div className="flex gap-2">
                <Link
                  to="/dashboard"
                  onClick={closeCheckout}
                  className="flex-1 rounded-lg bg-indigo-600 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Open Dashboard Orders
                </Link>
                <button
                  type="button"
                  onClick={closeCheckout}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Close
                </button>
              </div>
            </div>
          ) : pendingOrder ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                <p className="font-bold">Sandbox Mode (Local Dev)</p>
                <p className="mt-1 text-xs leading-relaxed">
                  Live Razorpay keys are not set in <code>backend/.env</code>. Order{' '}
                  <strong>{pendingOrder.orderNumber}</strong> ({formatINR(pendingOrder.totalAmount)})
                  is created in sandbox mock mode. Click below to simulate a verified gateway
                  payment and generate your Invoice PDF.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPendingOrder(null)}
                  className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy === 'mock'}
                  onClick={handleSandboxConfirm}
                  className="flex-1 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {busy === 'mock' ? 'Verifying...' : 'Simulate Paid'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleStartPayment} className="space-y-4">
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <strong>Certificate Name Notice:</strong> Enter your exact full name below with
                proper spelling for internships and invoices.
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                {lineItems.map((entry) => (
                  <div key={`${entry.itemType}-${entry.itemId}`} className="flex justify-between gap-3">
                    <span className="text-slate-700">
                      {entry.title}{' '}
                      <span className="text-xs capitalize text-slate-400">({entry.itemType})</span>
                    </span>
                    <span className="font-semibold text-slate-900">{formatINR(entry.price)}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 border-t border-slate-100 pt-3 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span>{formatINR(baseSubtotal)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-2 text-base font-bold text-slate-900">
                  <span>Total Payable</span>
                  <span>{formatINR(baseSubtotal)}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy === 'pay' || lineItems.length === 0}
                className="w-full rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {busy === 'pay' ? 'Creating Order...' : `Pay ${formatINR(baseSubtotal)}`}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

export default CheckoutModal
