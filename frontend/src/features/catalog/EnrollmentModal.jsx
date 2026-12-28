import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'
import { useSite } from '../../context/useSite'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'
import { formatINR } from '../../utils/formatCurrency'

function UpiQrPlaceholder() {
  return (
    <div className="mx-auto flex h-44 w-44 flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-3 text-center">
      <svg
        className="h-24 w-24 text-slate-700"
        viewBox="0 0 96 96"
        fill="none"
        aria-label="UPI QR Code Placeholder"
      >
        <rect x="6" y="6" width="28" height="28" rx="3" stroke="currentColor" strokeWidth="5" />
        <rect x="14" y="14" width="12" height="12" fill="currentColor" />
        <rect x="62" y="6" width="28" height="28" rx="3" stroke="currentColor" strokeWidth="5" />
        <rect x="70" y="14" width="12" height="12" fill="currentColor" />
        <rect x="6" y="62" width="28" height="28" rx="3" stroke="currentColor" strokeWidth="5" />
        <rect x="14" y="70" width="12" height="12" fill="currentColor" />
        <rect x="44" y="8" width="8" height="8" fill="currentColor" />
        <rect x="44" y="24" width="8" height="12" fill="currentColor" />
        <rect x="8" y="44" width="12" height="8" fill="currentColor" />
        <rect x="28" y="44" width="12" height="8" fill="currentColor" />
        <rect x="48" y="44" width="12" height="12" fill="currentColor" />
        <rect x="68" y="44" width="8" height="8" fill="currentColor" />
        <rect x="82" y="44" width="8" height="20" fill="currentColor" />
        <rect x="44" y="64" width="12" height="8" fill="currentColor" />
        <rect x="64" y="64" width="12" height="12" fill="currentColor" />
        <rect x="44" y="80" width="16" height="8" fill="currentColor" />
        <rect x="68" y="82" width="22" height="8" fill="currentColor" />
      </svg>
      <span className="mt-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        UPI QR Placeholder
      </span>
    </div>
  )
}

function StepIndicator({ step }) {
  const steps = [
    { id: 'details', label: '1. Details' },
    { id: 'payment', label: '2. Payment' },
    { id: 'done', label: '3. Submitted' },
  ]
  const activeIndex = steps.findIndex((s) => s.id === step)

  return (
    <ol className="flex items-center gap-2 text-xs font-medium" aria-label="Registration steps">
      {steps.map((s, idx) => {
        const isCurrent = idx === activeIndex
        const isCompleted = idx < activeIndex
        return (
          <li key={s.id} className="flex flex-1 items-center gap-2">
            <span
              className={`w-full rounded-full px-2.5 py-1 text-center transition ${
                isCurrent
                  ? 'bg-indigo-600 text-white'
                  : isCompleted
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-slate-100 text-slate-500'
              }`}
            >
              {s.label}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

const toTitleCase = (value) =>
  String(value || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')

function EnrollmentModal({ item, itemType, onClose }) {
  const { user, isAdmin, isEmployee } = useAuth()
  const { settings } = useSite()
  const upiId = settings?.paymentConfig?.upiId || 'nexats@upi'
  const qrCodeUrl = settings?.paymentConfig?.qrCodeUrl || ''
  const paymentInstructions =
    settings?.paymentConfig?.instructions ||
    'Scan the QR code or pay via UPI, then submit your 12-digit UTR / Transaction ID for verification.'
  const isInternship = itemType === 'internship'
  const priceValue = isInternship ? item?.fee : item?.price
  const isFreeInternship = isInternship && (Boolean(item?.isFree) || Number(priceValue) === 0)

  const [step, setStep] = useState('details') // 'details' | 'payment' | 'done'
  const [fullName, setFullName] = useState(() => toTitleCase(user?.name || ''))
  const [email, setEmail] = useState(user?.email || '')
  const [phone, setPhone] = useState('')
  const [portfolioUrl, setPortfolioUrl] = useState('')
  const [utrNumber, setUtrNumber] = useState('')
  const [copied, setCopied] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [enrollment, setEnrollment] = useState(null)

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  if (!item) return null

  if (isAdmin || isEmployee) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        onClick={onClose}
      >
        <div
          className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xl"
          onClick={(e) => e.stopPropagation()}
        >
          <span className="inline-flex rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
            Student Accounts Only
          </span>
          <h2 className="text-lg font-bold text-slate-900">
            Only student accounts can purchase or enroll.
          </h2>
          <p className="text-sm text-slate-600">
            {isAdmin
              ? 'Admin accounts cannot place orders or enroll in programs. Use the Admin Panel to manage offerings.'
              : 'Employee accounts have preview-only access on public catalog pages.'}
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              Close
            </button>
            <Link
              to={isAdmin ? '/admin' : '/employee'}
              onClick={onClose}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-600"
            >
              {isAdmin ? 'Manage in Admin' : 'Go to Employee Panel'}
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(upiId)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Ignore clipboard errors in restricted contexts
    }
  }

  const handleRegisterSubmit = async (e) => {
    e.preventDefault()
    setError('')

    const formattedName = toTitleCase(fullName)
    const trimmedEmail = email.trim()
    const trimmedPhone = phone.trim()
    const trimmedUrl = portfolioUrl.trim()

    if (!formattedName || formattedName.length < 2) {
      setError('Please enter your exact full name (at least 2 characters) for your documents.')
      return
    }
    setFullName(formattedName)
    if (!trimmedEmail || !/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.')
      return
    }
    if (!trimmedPhone || trimmedPhone.length < 7) {
      setError('Please enter a valid phone number.')
      return
    }
    if (trimmedUrl) {
      try {
        const parsed = new URL(trimmedUrl)
        if (!['http:', 'https:'].includes(parsed.protocol)) {
          throw new Error('Invalid protocol')
        }
      } catch {
        setError('GitHub / Portfolio URL must start with http:// or https://')
        return
      }
    }

    setSubmitting(true)
    try {
      const { data } = await api.post(ENDPOINTS.enrollments.create, {
        fullName: formattedName,
        certificateName: formattedName,
        email: trimmedEmail,
        phone: trimmedPhone,
        portfolioUrl: trimmedUrl,
        itemType,
        itemId: item._id,
      })
      setEnrollment(data.enrollment)
      const isFreeDone =
        data.enrollment.paymentStatus === 'verified' || Number(data.enrollment.amount) <= 0
      setStep(isFreeDone ? 'done' : 'payment')
      if (isFreeDone) {
        toast.success('Enrolled successfully! Your Offer Letter has been emailed and tasks are unlocked.')
      }
    } catch (err) {
      setError(err.normalizedMessage || 'Could not complete registration. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const handlePaymentSubmit = async (e) => {
    e.preventDefault()
    setError('')

    const cleanedUtr = utrNumber.trim().replace(/\s+/g, '')
    if (!/^\d{12}$/.test(cleanedUtr)) {
      setError('Please enter a valid 12-digit UTR / Transaction ID.')
      return
    }

    setSubmitting(true)
    try {
      const { data } = await api.post(ENDPOINTS.enrollments.submitPayment(enrollment._id), {
        utrNumber: cleanedUtr,
        paymentMethod: 'upi_manual',
      })
      setEnrollment(data.enrollment)
      setStep('done')
      toast.success('Payment submitted! After payment verification, we will send you the offer letter.')
    } catch (err) {
      setError(
        err.normalizedMessage || 'Could not submit payment reference. Please check and try again.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const headingText =
    step === 'details'
      ? item.title
      : step === 'payment'
        ? 'Complete UPI Payment'
        : enrollment?.utrNumber
          ? 'Payment Proof Submitted'
          : 'Registration Confirmed'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="enroll-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-4 border-b border-slate-100 p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                {isInternship ? 'Internship Registration' : 'Resource Checkout'}
              </span>
              <h2
                id="enroll-modal-title"
                className="mt-2 text-xl font-bold tracking-tight text-slate-900"
              >
                {headingText}
              </h2>
              {step === 'details' && (
                <p className="mt-1 text-sm text-slate-600">
                  Amount payable:{' '}
                  {isFreeInternship ? (
                    <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                      FREE
                    </span>
                  ) : (
                    <strong className="font-semibold text-slate-900">
                      {formatINR(priceValue)}
                    </strong>
                  )}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close registration modal"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          </div>

          {!isFreeInternship && <StepIndicator step={step} />}
        </div>

        {step === 'details' && (
          <form onSubmit={handleRegisterSubmit} className="space-y-4 p-6" noValidate>
            <div
              role="note"
              className="flex gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950"
            >
              <svg
                className="mt-0.5 h-5 w-5 shrink-0 text-amber-600"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z"
                  clipRule="evenodd"
                />
              </svg>
              <div>
                <p className="font-semibold">Important: Exact Certificate Name</p>
                <p className="mt-0.5 text-xs leading-relaxed text-amber-900">
                  Please enter your <strong>exact full name</strong> with correct spelling and
                  capitalization as it should appear on your certificate. Corrections after
                  issuance may not be permitted.
                </p>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="enroll-name" className="block text-sm font-medium text-slate-700">
                Full Name (for Documents) <span className="text-red-500">*</span>
              </label>
              <input
                id="enroll-name"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                onBlur={() => setFullName((prev) => toTitleCase(prev))}
                placeholder="e.g., Raju Kumar Kushwaha"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium leading-relaxed text-amber-900">
                Important: Please enter your exact full name. This exact name will be printed on your
                Internship Offer Letter and Completion Certificate and cannot be changed later.
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="enroll-email" className="block text-sm font-medium text-slate-700">
                Email Address <span className="text-red-500">*</span>
              </label>
              <input
                id="enroll-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="enroll-phone" className="block text-sm font-medium text-slate-700">
                Phone Number <span className="text-red-500">*</span>
              </label>
              <input
                id="enroll-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="enroll-portfolio"
                className="block text-sm font-medium text-slate-700"
              >
                GitHub / Portfolio URL{' '}
                <span className="text-xs font-normal text-slate-400">(Optional)</span>
              </label>
              <input
                id="enroll-portfolio"
                type="url"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                placeholder="https://github.com/username"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  isFreeInternship
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-indigo-600 hover:bg-indigo-700'
                }`}
              >
                {submitting
                  ? 'Enrolling...'
                  : isFreeInternship
                    ? 'Enroll Now (Free)'
                    : priceValue > 0
                      ? 'Continue to Payment'
                      : 'Confirm Registration'}
              </button>
            </div>
          </form>
        )}

        {step === 'payment' && enrollment && (
          <form onSubmit={handlePaymentSubmit} className="space-y-5 p-6" noValidate>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Amount to Pay
                  </p>
                  <p className="text-2xl font-bold text-slate-900">
                    {formatINR(enrollment.amount)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-medium text-slate-500">Reference ID</p>
                  <p className="font-mono text-xs font-semibold text-slate-800">
                    {enrollment._id}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3 text-center">
              {qrCodeUrl ? (
                <img
                  src={qrCodeUrl}
                  alt="Merchant UPI QR Code"
                  className="mx-auto h-44 w-44 rounded-xl border border-slate-200 object-contain p-1"
                />
              ) : (
                <UpiQrPlaceholder />
              )}
              <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm">
                <span className="font-mono font-medium text-slate-800">{upiId}</span>
                <button
                  type="button"
                  onClick={handleCopyUpi}
                  className="rounded bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                >
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p className="text-xs text-slate-500">
                {paymentInstructions} Amount:{' '}
                <strong>{formatINR(enrollment.amount)}</strong>.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="payment-utr" className="block text-sm font-medium text-slate-700">
                  12-Digit UTR / Transaction ID <span className="text-red-500">*</span>
                </label>
                <span className="font-mono text-xs text-slate-500">
                  {utrNumber.length}/12 digits
                </span>
              </div>
              <input
                id="payment-utr"
                type="text"
                inputMode="numeric"
                maxLength={12}
                required
                value={utrNumber}
                onChange={(e) => setUtrNumber(e.target.value.replace(/\D/g, '').slice(0, 12))}
                placeholder="e.g., 435612345678"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm tracking-wider text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
              <p className="text-xs text-slate-500">
                Find this 12-digit reference number in your UPI app&apos;s payment receipt.
              </p>
            </div>

            <div className="rounded-xl border border-blue-200 bg-blue-50 p-3.5 text-xs leading-relaxed text-blue-900">
              <p>
                <strong>Verification Timeline:</strong> Payments submitted via UPI are manually
                verified by our team within <strong>24 business hours</strong>. You will receive
                confirmation at <strong>{enrollment.email}</strong>.
              </p>
              <p className="mt-1.5">
                By submitting payment, you agree to our{' '}
                <Link
                  to="/refund-policy"
                  onClick={onClose}
                  className="font-semibold underline hover:text-blue-700"
                >
                  Refund Policy
                </Link>
                .
              </p>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                Pay Later
              </button>
              <button
                type="submit"
                disabled={submitting || utrNumber.length !== 12}
                className="flex-1 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Submit UTR'}
              </button>
            </div>
          </form>
        )}

        {step === 'done' && enrollment && (
          <div className="space-y-5 p-6">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <p className="font-semibold">
                {enrollment.paymentStatus === 'verified' && (enrollment.paymentMethod === 'free' || Number(enrollment.amount) === 0)
                  ? 'You are enrolled! Your Offer Letter has been sent to your email.'
                  : enrollment.utrNumber
                    ? 'Thank you! Your UTR has been submitted for verification.'
                    : 'Your registration has been recorded!'}
              </p>
              <p className="mt-1 font-medium text-emerald-800">
                {enrollment.paymentStatus === 'verified' && (enrollment.paymentMethod === 'free' || Number(enrollment.amount) === 0)
                  ? 'Your weekly tasks and Download Offer Letter button are now unlocked in your Student Dashboard.'
                  : 'After payment verification, we will send you the offer letter.'}
              </p>
              <p className="mt-1 text-xs text-emerald-800">
                Confirmation details will also be sent to <strong>{enrollment.email}</strong>.
              </p>
            </div>

            <dl className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Reference ID</dt>
                <dd className="font-mono text-xs font-medium text-slate-900">{enrollment._id}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Selected Item</dt>
                <dd className="text-right font-medium text-slate-900">{enrollment.itemTitle}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Certificate Name</dt>
                <dd className="text-right font-semibold text-slate-900">
                  {enrollment.certificateName || enrollment.fullName}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Amount</dt>
                <dd className="font-semibold text-slate-900">
                  {enrollment.paymentMethod === 'free' || Number(enrollment.amount) === 0 ? (
                    <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                      FREE
                    </span>
                  ) : (
                    formatINR(enrollment.amount)
                  )}
                </dd>
              </div>
              {enrollment.utrNumber && (
                <>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">UTR Number</dt>
                    <dd className="font-mono text-xs font-semibold text-slate-900">
                      {enrollment.utrNumber}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Payment Status</dt>
                    <dd className="font-medium capitalize text-amber-700">
                      {enrollment.paymentStatus}
                    </dd>
                  </div>
                </>
              )}
            </dl>

            <p className="text-center text-xs text-slate-500">
              Questions about verification or cancellations? Review our{' '}
              <Link
                to="/refund-policy"
                onClick={onClose}
                className="font-semibold text-indigo-600 hover:underline"
              >
                Refund Policy
              </Link>
              .
            </p>

            {enrollment.paymentStatus === 'verified' && isInternship ? (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  Close
                </button>
                <Link
                  to={`/student/internships/${enrollment._id}`}
                  onClick={onClose}
                  className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
                >
                  Open Internship Tasks →
                </Link>
              </div>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
              >
                Done
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default EnrollmentModal
