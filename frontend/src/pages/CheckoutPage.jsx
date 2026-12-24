import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

/**
 * Direct /checkout route guard:
 * - Admin accounts redirect straight to /admin with an info notice.
 * - Employee accounts redirect straight to /employee with an info notice.
 * - Unauthenticated visitors redirect to /login.
 * - Student accounts are directed to /internships or /notes to click Buy Now / Enroll Now.
 */
function CheckoutPage() {
  const { loading, isAuthenticated, isAdmin, isEmployee } = useAuth()

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-slate-600">
        Checking session...
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: { pathname: '/checkout' } }} replace />
  }

  if (isAdmin) {
    return (
      <Navigate
        to="/admin"
        state={{ notice: 'Admin accounts cannot place orders.' }}
        replace
      />
    )
  }

  if (isEmployee) {
    return (
      <Navigate
        to="/employee"
        state={{ notice: 'Employee accounts cannot place orders.' }}
        replace
      />
    )
  }

  return (
    <section className="mx-auto max-w-xl space-y-4 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
      <h1 className="text-2xl font-bold text-slate-900">Direct Checkout</h1>
      <p className="text-sm text-slate-600">
        Select an internship or study resource and click <strong>Enroll Now</strong> or{' '}
        <strong>Buy Now</strong> for instant direct checkout.
      </p>
      <div className="flex justify-center gap-3 pt-2">
        <Link
          to="/internships"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Browse Internships
        </Link>
        <Link
          to="/notes"
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
        >
          Browse Notes
        </Link>
      </div>
    </section>
  )
}

export default CheckoutPage
