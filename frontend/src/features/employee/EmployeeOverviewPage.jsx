import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'

const MODULE_CARDS = [
  {
    permission: 'manage_internships',
    countKey: 'internships',
    title: 'Manage Internships',
    desc: 'Create and maintain active virtual internship programs.',
    to: '/employee/internships',
  },
  {
    permission: 'review_tasks',
    countKey: null,
    title: 'Task Review Queue',
    desc: 'Evaluate weekly submissions, assign marks, and post mentor feedback.',
    to: '/employee/reviews',
  },
  {
    permission: 'manage_notes',
    countKey: 'notes',
    title: 'Manage Notes & Kits',
    desc: 'Keep study notes and project kit listings accurate and up to date.',
    to: '/employee/notes',
  },
  {
    permission: 'manage_certificates',
    countKey: 'certificates',
    title: 'Issue Certificates',
    desc: 'Issue QR-verifiable completion certificates for eligible learners.',
    to: '/employee/certificates',
  },
  {
    permission: 'manage_tickets',
    countKey: 'openTickets',
    title: 'Support Tickets',
    desc: 'Respond to open student queries and resolve issues.',
    to: '/employee/tickets',
  },
  {
    permission: 'manage_leads',
    countKey: 'leads',
    title: 'Assigned Leads',
    desc: 'Follow up with leads assigned to you and update their status.',
    to: '/employee/leads',
  },
]

export function EmployeeOverviewPage() {
  const location = useLocation()
  const notice = location.state?.notice || ''
  const { user, hasPermission } = useAuth()
  const [counts, setCounts] = useState({})

  useEffect(() => {
    let cancelled = false
    api
      .get(ENDPOINTS.employee.me)
      .then(({ data }) => {
        if (!cancelled) setCounts(data.counts || {})
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const allowedCards = MODULE_CARDS.filter((c) => hasPermission(c.permission))

  return (
    <section className="space-y-6">
      <div>
        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 capitalize">
          {user?.role} Access
        </span>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          Welcome back, {user?.name}
        </h1>
        <p className="text-sm text-slate-600">
          Your workspace displays only the modules granted by your administrator.
        </p>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900"
        >
          {notice}
        </div>
      )}

      {allowedCards.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No module permissions have been assigned to your account yet. Please contact the admin.
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {allowedCards.map((card) => (
            <Link
              key={card.permission}
              to={card.to}
              className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
            >
              <div className="flex items-start justify-between">
                <h2 className="text-base font-bold text-slate-900 group-hover:text-emerald-700">
                  {card.title}
                </h2>
                {card.countKey && counts[card.countKey] !== undefined && (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                    {counts[card.countKey]}
                  </span>
                )}
              </div>
              <p className="mt-2 flex-1 text-sm text-slate-600">{card.desc}</p>
              <span className="mt-4 text-xs font-semibold text-emerald-700">Open Module →</span>
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}

export function EmployeeSimpleListPage({ endpoint, title, subtitle, listKey, fields }) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    api
      .get(endpoint)
      .then(({ data }) => {
        if (!cancelled) setItems(data[listKey] || [])
      })
      .catch((err) => {
        if (!cancelled) setError(err.normalizedMessage || 'Access denied or failed to load.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [endpoint, listKey])

  return (
    <section className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        <p className="text-sm text-slate-600">{subtitle}</p>
      </div>
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No records available.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  {fields.map((f) => (
                    <th key={f.label} className="px-5 py-3">
                      {f.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((row) => (
                  <tr key={row._id || row.id} className="hover:bg-slate-50">
                    {fields.map((f) => (
                      <td key={f.label} className="px-5 py-3 text-slate-700">
                        {f.render ? f.render(row) : row[f.key] ?? '—'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  )
}
