import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { BRAND_SHORT_NAME } from '../../constants/brand'
import { useAuth } from '../../context/useAuth'
import ThemeToggle from '../../components/ThemeToggle'

const ADMIN_NAV = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/employees', label: 'Team (Admins & Employees)' },
  { to: '/admin/students', label: 'Students & Payments' },
  { to: '/admin/reports', label: 'Analytics & Reports' },
  { to: '/admin/commerce', label: 'Gateway Orders' },
  { to: '/admin/payments', label: 'UPI Payments Queue' },
  { to: '/admin/enrollments', label: 'Enrollments' },
  { to: '/admin/reviews', label: 'Task Reviews' },
  { to: '/admin/catalog', label: 'Internships & Notes' },
  { to: '/admin/certificates', label: 'Certificates' },
  { to: '/admin/careers', label: 'Careers / Jobs' },
  { to: '/admin/tickets', label: 'Support Tickets' },
  { to: '/admin/audit-logs', label: 'Audit Logs' },
  { to: '/admin/home', label: 'Homepage / CMS' },
  { to: '/admin/settings', label: 'Site CMS & Settings' },
  { to: '/admin/health', label: 'Health & Backups' },
]

function AdminLayout() {
  const { user, isAdmin, logout } = useAuth()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const linkClass = ({ isActive }) =>
    `flex items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-indigo-600 text-white shadow-xs'
        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
    }`

  return (
    <div className="flex h-screen overflow-hidden bg-slate-100 text-slate-900">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-screen w-64 shrink-0 flex-col overflow-hidden bg-slate-900 text-white transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-800 px-5">
          <Link to="/admin" className="inline-flex items-center gap-2.5 font-bold">
            <img
              src="/logo.png"
              alt={BRAND_SHORT_NAME}
              className="h-12 w-12 shrink-0 rounded-full bg-white object-contain p-1"
            />
            <span className="tracking-tight">{BRAND_SHORT_NAME} Admin</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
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
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-4" aria-label="Admin sidebar navigation">
          {ADMIN_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={linkClass}
            >
              <span>{item.label}</span>
            </NavLink>
          ))}
          {isAdmin && (
            <div className="mt-4 space-y-1 border-t border-slate-800 pt-4">
              <NavLink
                to="/employee"
                onClick={() => setSidebarOpen(false)}
                className="flex items-center gap-2.5 rounded-lg bg-slate-800/80 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
              >
                <span>Employee Portal View →</span>
              </NavLink>
            </div>
          )}
        </nav>

        <div className="mt-auto shrink-0 space-y-3 border-t border-slate-800 p-4">
          <div className="rounded-lg bg-slate-800/70 px-3 py-2.5 text-xs">
            <p className="font-semibold text-white">{user?.name || 'Admin'}</p>
            <p className="truncate text-slate-400">{user?.email}</p>
          </div>
          <div className="flex gap-2">
            <Link
              to="/"
              onClick={() => setSidebarOpen(false)}
              className="flex-1 rounded-lg border border-slate-700 px-3 py-2 text-center text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
            >
              Home
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex-1 rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-red-300 transition hover:bg-slate-700"
            >
              Logout
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex h-screen min-w-0 flex-1 flex-col overflow-y-auto">
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 lg:hidden"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <span className="text-sm font-semibold text-slate-700">Admin Console</span>
          </div>

          <Link
            to="/"
            className="text-xs font-semibold text-indigo-600 hover:underline lg:hidden"
          >
            Back to Site
          </Link>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default AdminLayout
