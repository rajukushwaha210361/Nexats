import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { BRAND_SHORT_NAME } from '../../constants/brand'
import { useAuth } from '../../context/useAuth'
import ThemeToggle from '../../components/ThemeToggle'

const STUDENT_NAV = [
  { to: '/dashboard', label: 'My Internships', end: true },
  { to: '/dashboard/tasks', label: 'Tasks' },
  { to: '/dashboard/notes', label: 'Notes' },
  { to: '/dashboard/certificates', label: 'Certificates' },
  { to: '/dashboard/payments', label: 'Payments' },
  { to: '/dashboard/job-applications', label: 'Job Applications' },
  { to: '/dashboard/support', label: 'Support' },
  { to: '/dashboard/profile', label: 'Profile' },
]

function UserLayout() {
  const { user, logout } = useAuth()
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
        : 'text-slate-600 hover:bg-indigo-50 hover:text-indigo-700'
    }`

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-900">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-screen w-64 shrink-0 flex-col overflow-hidden border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-100 px-5">
          <Link to="/" className="inline-flex items-center gap-2.5 font-bold text-slate-900">
            <img
              src="/logo.png"
              alt={BRAND_SHORT_NAME}
              className="h-12 w-12 shrink-0 rounded-full bg-white object-contain p-1 shadow-xs"
            />
            <span className="tracking-tight">{BRAND_SHORT_NAME} Student</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
          >
            ✕
          </button>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-4" aria-label="Student sidebar navigation">
          {STUDENT_NAV.map((item) => (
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
        </nav>

        <div className="mt-auto shrink-0 space-y-3 border-t border-slate-100 p-4">
          <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs">
            <p className="font-semibold text-slate-900">{user?.name || 'Student'}</p>
            <p className="truncate text-slate-500">{user?.email}</p>
          </div>
          <div className="flex gap-2">
            <Link
              to="/"
              onClick={() => setSidebarOpen(false)}
              className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-center text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Home
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex-1 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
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
            <span className="text-sm font-semibold text-slate-700">Student Portal</span>
          </div>
          <Link to="/internships" className="text-xs font-semibold text-indigo-600 hover:underline">
            Browse Catalog
          </Link>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default UserLayout
