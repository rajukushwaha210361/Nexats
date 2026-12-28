import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'
import { formatINR } from '../../utils/formatCurrency'

function DetailModal({ item, itemType, onClose, onEnroll }) {
  const { isAuthenticated, isAdmin, isEmployee, isStudent } = useAuth()
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  if (!item) return null

  const isInternship = itemType === 'internship'
  const priceValue = isInternship ? item.fee : item.price

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                {isInternship ? item.domain : item.category}
              </span>
              {isInternship && item.duration && (
                <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                  {item.duration}
                </span>
              )}
            </div>
            <h2
              id="detail-modal-title"
              className="text-xl font-bold tracking-tight text-slate-900"
            >
              {item.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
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

        <div className="space-y-5 p-6">
          {isInternship ? (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Weekly Tasks &amp; Curriculum
              </h3>
              {item.tasksLocked && !isAdmin && !isEmployee ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-900">
                  {item.paymentStatus === 'pending'
                    ? 'Your payment is under verification. Weekly task details will unlock automatically once your payment is verified.'
                    : 'Task details are locked. Enroll and complete payment verification to unlock your weekly tasks and certificate.'}
                </div>
              ) : Array.isArray(item.syllabus) && item.syllabus.length > 0 ? (
                <ul className="space-y-2">
                  {item.syllabus.map((moduleTitle, index) => (
                    <li
                      key={`${moduleTitle}-${index}`}
                      className="flex items-start gap-3 rounded-lg bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700"
                    >
                      <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
                        {index + 1}
                      </span>
                      <span>{moduleTitle}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">
                  Weekly tasks will be shared inside your dashboard after payment verification.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                About This Resource
              </h3>
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {item.description}
              </p>
              {item.hasFile && (
                <p className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                  Includes downloadable digital material delivered after registration confirmation.
                </p>
              )}
            </div>
          )}

          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
            <strong className="font-semibold">Certificate Notice:</strong> Enter your exact full
            name during registration as you want it printed on your certificate.
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-6 py-4">
          <div>
            <p className="text-xs font-medium text-slate-500">
              {isInternship ? 'Program Fee' : 'Price'}
            </p>
            {isInternship && (item.isFree || Number(priceValue) === 0) ? (
              <span className="mt-1 inline-flex items-center rounded-full bg-emerald-100 px-3 py-1 text-sm font-extrabold tracking-wide text-emerald-800">
                FREE
              </span>
            ) : (
              <p className="text-2xl font-bold text-slate-900">{formatINR(priceValue)}</p>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Close
            </button>
            {isAdmin ? (
              <Link
                to="/admin"
                onClick={onClose}
                className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-600"
              >
                Manage in Admin
              </Link>
            ) : isEmployee ? (
              <span className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-600">
                View Only / Preview
              </span>
            ) : isInternship && isAuthenticated && isStudent && item.isEnrolled ? (
              item.paymentStatus === 'verified' ? (
                <Link
                  to={`/student/internships/${item.enrollmentId || item._id}`}
                  onClick={onClose}
                  className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                >
                  Go to Tasks / Open Internship
                </Link>
              ) : item.paymentStatus === 'rejected' ? (
                <Link
                  to="/dashboard/support"
                  onClick={onClose}
                  className="rounded-lg bg-red-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-red-700"
                >
                  Payment Rejected — Contact Support
                </Link>
              ) : (
                <div className="flex flex-col items-end gap-1">
                  <button
                    type="button"
                    disabled
                    className="cursor-not-allowed rounded-lg bg-amber-100 px-4 py-2.5 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-300"
                  >
                    Payment Under Verification
                  </button>
                  <span className="text-[11px] font-medium text-amber-800">
                    After payment verification, we will send you the offer letter.
                  </span>
                </div>
              )
            ) : (
              <button
                type="button"
                onClick={() => onEnroll(item)}
                className={`rounded-lg px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition ${
                  isInternship && (item.isFree || Number(priceValue) === 0)
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-indigo-600 hover:bg-indigo-700'
                }`}
              >
                {isInternship
                  ? item.isFree || Number(priceValue) === 0
                    ? 'Enroll Now (Free)'
                    : 'Enroll Now'
                  : 'Register & Get'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default DetailModal
