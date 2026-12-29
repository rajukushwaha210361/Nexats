import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { BRAND_SHORT_NAME } from '../../constants/brand'
import { useAuth } from '../../context/useAuth'
import ThemeToggle from '../../components/ThemeToggle'

// Dynamic sidebar items — ONLY rendered when the employee holds the matching permission
const EMPLOYEE_MENU = [
  { to: '/employee', label: 'Workspace Overview', end: true, permission: null },
  { to: '/employee/students', label: 'Students & Payments', permission: null },
  { to: '/employee/internships', label: 'Manage Internships', permission: 'manage_internships' },
  { to: '/employee/reviews', label: 'Review Tasks', permission: 'review_tasks' },
  { to: '/employee/notes', label: 'Manage Notes', permission: 'manage_notes' },
  { to: '/employee/certificates', label: 'Issue Certificates', permission: 'manage_certificates' },
  { to: '/employee/tickets', label: 'Support Tickets', permission: 'manage_tickets' },
  { to: '/employee/careers', label: 'Manage Careers', permission: 'manage_careers' },
]

function EmployeeLayout() {
  const { user, isAdmin, hasPermission, logout } = useAuth()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const visibleItems = EMPLOYEE_MENU.filter(
    (item) => !item.permission || hasPermission(item.permission),
  )

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const linkClass = ({ isActive }) =>
    `flex items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-emerald-600 text-white shadow-xs'
        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
    }`

  return (
    <div className="flex h-screen overflow-hidden bg-slate-100 text-slate-900">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-screen w-64 shrink-0 flex-col overflow-hidden bg-slate-900 text-white transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-800 px-5">
          <Link to="/employee" className="inline-flex items-center gap-2.5 font-bold">
            <img
              src="/logo.png"
              alt={BRAND_SHORT_NAME}
              className="h-12 w-12 shrink-0 rounded-full bg-white object-contain p-1"
            />
            <span className="tracking-tight">{BRAND_SHORT_NAME} Staff</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          >
            ✕
          </button>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-4" aria-label="Employee sidebar navigation">
          {visibleItems.map((item) => (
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
            <div className="mt-4 border-t border-slate-800 pt-4">
              <Link
                to="/admin"
                onClick={() => setSidebarOpen(false)}
                className="flex items-center gap-2 rounded-lg bg-indigo-500/20 px-3.5 py-2.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/30"
              >
                ← Back to Admin Panel
              </Link>
            </div>
          )}
        </nav>

        <div className="mt-auto shrink-0 space-y-3 border-t border-slate-800 p-4">
          <div className="rounded-lg bg-slate-800/70 px-3 py-2.5 text-xs">
            <p className="font-semibold text-white">{user?.name || 'Employee'}</p>
            <p className="truncate text-slate-400">{user?.email}</p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
              {user?.role}
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              to="/"
              onClick={() => setSidebarOpen(false)}
              className="flex-1 rounded-lg border border-slate-700 px-3 py-2 text-center text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              Home
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex-1 rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-slate-700"
            >
              Logout
            </button>
          </div>
        </div>
      </aside>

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
            <span className="text-sm font-semibold text-slate-700">Employee Workspace</span>
          </div>
          <Link to="/" className="text-xs font-semibold text-indigo-600 hover:underline lg:hidden">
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

export default EmployeeLayout
