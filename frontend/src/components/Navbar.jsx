import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { BRAND_SHORT_NAME } from '../constants/brand'
import { useAuth } from '../context/useAuth'
import { useSite } from '../context/useSite'
import ThemeToggle from './ThemeToggle'

const PUBLIC_NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/internships', label: 'Internships' },
  { to: '/notes', label: 'Notes' },
  { to: '/services', label: 'Services' },
  { to: '/careers', label: 'Careers' },
  { to: '/verify', label: 'certificate verification' },
]

function Navbar() {
  const { user, isAuthenticated, isAdmin, isEmployee, isStudent, logout } = useAuth()
  const { settings } = useSite()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const brandName = settings?.shortName || BRAND_SHORT_NAME
  const announcement = settings?.announcementBar

  const closeMenu = () => setMenuOpen(false)

  const handleLogout = () => {
    logout()
    closeMenu()
    navigate('/')
  }

  const navItems = [
    ...PUBLIC_NAV_ITEMS,
    ...(isAuthenticated && isStudent ? [{ to: '/dashboard', label: 'Dashboard' }] : []),
    ...(isAuthenticated && isEmployee ? [{ to: '/employee', label: 'Employee Portal' }] : []),
    ...(isAuthenticated && isAdmin ? [{ to: '/admin', label: 'Admin' }] : []),
  ]

  const navLinkClass = ({ isActive }) =>
    `px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-indigo-50 text-indigo-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      {announcement?.enabled && announcement?.text && (
        <div className="bg-indigo-600 px-4 py-1.5 text-center text-xs font-semibold text-white">
          {announcement.link ? (
            <Link to={announcement.link} className="hover:underline">
              {announcement.text} →
            </Link>
          ) : (
            <span>{announcement.text}</span>
          )}
        </div>
      )}
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 font-bold text-slate-900"
          onClick={closeMenu}
        >
          {settings?.logoUrl ? (
            <img src={settings.logoUrl} alt={brandName} className="h-9 w-9 rounded-lg object-cover" />
          ) : (
            <span
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white shadow-sm"
              aria-hidden="true"
            >
              {brandName.charAt(0).toUpperCase()}
            </span>
          )}
          <span className="text-lg tracking-tight">{brandName}</span>
        </Link>

        <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Main navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={navLinkClass}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          <ThemeToggle />
          {isAuthenticated ? (
            <>
              <span className="text-sm font-medium text-slate-700">{user.name}</span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100"
              >
                Logout
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700"
            >
              Login
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <ThemeToggle />
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <span className="flex w-5 flex-col gap-1.5">
              <span className="block h-0.5 w-full rounded bg-current" />
              <span className="block h-0.5 w-full rounded bg-current" />
              <span className="block h-0.5 w-full rounded bg-current" />
            </span>
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden"
          aria-label="Mobile navigation"
        >
          <div className="flex flex-col gap-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={navLinkClass}
                onClick={closeMenu}
              >
                {item.label}
              </NavLink>
            ))}

            <div className="mt-2 flex flex-col gap-2 border-t border-slate-100 pt-3">
              {isAuthenticated ? (
                <>
                  <div className="px-3 text-sm font-medium text-slate-700">
                    Signed in as {user.name}
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                    onClick={closeMenu}
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    className="inline-flex items-center justify-center rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    onClick={closeMenu}
                  >
                    Create Account
                  </Link>
                </>
              )}
            </div>
          </div>
        </nav>
      )}
    </header>
  )
}

export default Navbar
