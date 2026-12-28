import { useCallback, useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import DetailModal from '../features/catalog/DetailModal'
import EnrollmentModal from '../features/catalog/EnrollmentModal'
import api from '../services/api'
import { ENDPOINTS } from '../services/endpoints'
import { formatINR } from '../utils/formatCurrency'

function InternshipsPage() {
  const { user, isAuthenticated, isAdmin, isEmployee, isStudent } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [internships, setInternships] = useState([])
  const [categories, setCategories] = useState([])
  const [enrolledIds, setEnrolledIds] = useState(() => new Set())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [detailItem, setDetailItem] = useState(null)
  const [enrollItem, setEnrollItem] = useState(null)

  const fetchInternships = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [intRes, catRes] = await Promise.all([
        api.get(ENDPOINTS.internships.list),
        api.get(ENDPOINTS.internships.categories),
      ])
      setInternships(intRes.data.internships || [])
      setCategories(catRes.data.categories || [])
    } catch (err) {
      setError(err.normalizedMessage || 'Failed to load internships.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    Promise.all([
      api.get(ENDPOINTS.internships.list),
      api.get(ENDPOINTS.internships.categories),
    ])
      .then(([intRes, catRes]) => {
        if (!cancelled) {
          setInternships(intRes.data.internships || [])
          setCategories(catRes.data.categories || [])
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.normalizedMessage || 'Failed to load internships.')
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

  useEffect(() => {
    if (!isAuthenticated || !isStudent || !user) {
      return undefined
    }
    let cancelled = false
    api
      .get(ENDPOINTS.student.enrollments)
      .then(({ data }) => {
        if (cancelled) return
        const ids = new Set(
          (data.enrollments || [])
            .filter((e) => e.itemType === 'internship' && e.status !== 'cancelled')
            .map((e) => String(e.internship?._id || e.internship || ''))
            .filter(Boolean),
        )
        setEnrolledIds(ids)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [isAuthenticated, isStudent, user])

  const activeEnrolledIds = useMemo(
    () => (isAuthenticated && isStudent && user ? enrolledIds : new Set()),
    [isAuthenticated, isStudent, user, enrolledIds],
  )

  const categoryTabs = useMemo(() => {
    if (categories.length > 0) {
      return [
        { key: 'All', label: 'All' },
        ...categories.map((c) => ({ key: c.slug, label: c.name })),
      ]
    }
    const unique = Array.from(new Set(internships.map((item) => item.domain).filter(Boolean)))
    return [{ key: 'All', label: 'All' }, ...unique.map((d) => ({ key: d, label: d }))]
  }, [categories, internships])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return internships.filter((item) => {
      const itemCatSlug = item.categoryId?.slug || item.categorySlug || ''
      const matchesCat =
        selectedCategory === 'All' ||
        itemCatSlug === selectedCategory ||
        item.domain === selectedCategory
      const matchesSearch =
        !query ||
        item.title.toLowerCase().includes(query) ||
        item.domain.toLowerCase().includes(query) ||
        (item.categoryId?.name || '').toLowerCase().includes(query)
      return matchesCat && matchesSearch
    })
  }, [internships, search, selectedCategory])

  const handleOpenDetails = async (item) => {
    setDetailItem(item)
    try {
      const { data } = await api.get(ENDPOINTS.internships.detail(item._id))
      if (data?.internship) {
        setDetailItem(data.internship)
      }
    } catch {
      // Keep card item if detail refresh fails
    }
  }

  const handleOpenEnroll = (item) => {
    setDetailItem(null)
    if (!isAuthenticated || !user) {
      toast('Please login to enroll in this internship.', { icon: '🔒' })
      navigate('/login', { state: { from: { pathname: location.pathname } } })
      return
    }
    if (item.isEnrolled || activeEnrolledIds.has(String(item._id))) {
      if (item.paymentStatus === 'verified') {
        navigate(`/student/internships/${item.enrollmentId || item._id}`)
      } else {
        toast('You are already enrolled in this internship.')
        navigate('/dashboard')
      }
      return
    }
    setEnrollItem(item)
  }

  return (
    <section className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            Internship Programs
          </span>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Internships
          </h1>
          <p className="max-w-2xl text-slate-600">
            Project-driven internships designed to build real-world portfolios and earn verifiable
            certificates.
          </p>
        </div>

        <div className="w-full sm:w-72">
          <label htmlFor="internship-search" className="sr-only">
            Search internships
          </label>
          <input
            id="internship-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title or domain..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </div>
      </div>

      {categoryTabs.length > 1 && (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Internship categories">
          {categoryTabs.map((tabItem) => (
            <button
              key={tabItem.key}
              type="button"
              role="tab"
              aria-selected={selectedCategory === tabItem.key}
              onClick={() => setSelectedCategory(tabItem.key)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                selectedCategory === tabItem.key
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tabItem.label}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="animate-pulse space-y-4 rounded-2xl border border-slate-200 bg-white p-6"
            >
              <div className="h-5 w-24 rounded-full bg-slate-200" />
              <div className="h-6 w-3/4 rounded bg-slate-200" />
              <div className="space-y-2">
                <div className="h-4 w-full rounded bg-slate-100" />
                <div className="h-4 w-5/6 rounded bg-slate-100" />
              </div>
              <div className="h-10 w-full rounded-lg bg-slate-200" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="font-semibold text-red-800">{error}</p>
          <button
            type="button"
            onClick={fetchInternships}
            className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
          >
            Try Again
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <h2 className="text-lg font-semibold text-slate-900">No internships found</h2>
          <p className="mt-1 text-sm text-slate-500">
            {internships.length === 0
              ? 'New internship cohorts will be published here soon.'
              : 'Try adjusting your search or domain filter.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <article
              key={item._id}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-indigo-200 hover:shadow-md"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                  {item.categoryId?.name || item.domain}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                  {item.duration || `${item.durationWeeks || 4} Weeks`}
                </span>
              </div>

              <h2 className="mt-4 text-lg font-bold tracking-tight text-slate-900">{item.title}</h2>

              {!item.tasksLocked && Array.isArray(item.syllabus) && item.syllabus.length > 0 ? (
                <ul className="mt-3 space-y-1.5 text-sm text-slate-600">
                  {item.syllabus.slice(0, 3).map((topic, idx) => (
                    <li key={`${topic}-${idx}`} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                      <span className="line-clamp-1">{topic}</span>
                    </li>
                  ))}
                  {item.syllabus.length > 3 && (
                    <li className="text-xs font-medium text-indigo-600">
                      +{item.syllabus.length - 3} more module
                      {item.syllabus.length - 3 > 1 ? 's' : ''}
                    </li>
                  )}
                </ul>
              ) : (
                <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                  {item.paymentStatus === 'pending'
                    ? 'Payment under verification — weekly tasks will unlock once verified.'
                    : 'Weekly tasks & deliverables unlock after enrollment and payment verification.'}
                </p>
              )}

              <div className="mt-auto pt-6">
                <div className="mb-4 flex items-baseline justify-between border-t border-slate-100 pt-4">
                  <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Program Fee
                  </span>
                  {item.isFree || Number(item.fee) === 0 ? (
                    <span className="inline-flex items-center rounded-full bg-emerald-100 px-3 py-1 text-sm font-extrabold tracking-wide text-emerald-800">
                      FREE
                    </span>
                  ) : (
                    <span className="text-2xl font-bold text-slate-900">{formatINR(item.fee)}</span>
                  )}
                </div>

                <div className="space-y-2">
                  {isAdmin ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDetailItem(item)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                      >
                        Details
                      </button>
                      <Link
                        to="/admin"
                        className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-600"
                      >
                        Manage in Admin
                      </Link>
                    </div>
                  ) : isEmployee ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDetailItem(item)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                      >
                        Details
                      </button>
                      <span className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-500">
                        View Only / Preview
                      </span>
                    </div>
                  ) : isAuthenticated && isStudent && (item.isEnrolled || activeEnrolledIds.has(String(item._id))) ? (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenDetails(item)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                        >
                          Details
                        </button>
                        {item.paymentStatus === 'verified' ? (
                          <Link
                            to={`/student/internships/${item.enrollmentId || item._id}`}
                            className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
                          >
                            Open Internship
                          </Link>
                        ) : item.paymentStatus === 'rejected' ? (
                          <Link
                            to="/dashboard/support"
                            className="inline-flex items-center justify-center rounded-lg bg-red-50 px-2.5 py-2 text-center text-[11px] font-semibold text-red-700 ring-1 ring-inset ring-red-200 hover:bg-red-100"
                          >
                            Payment Rejected
                          </Link>
                        ) : (
                          <button
                            type="button"
                            disabled
                            className="cursor-not-allowed rounded-lg bg-amber-50 px-2.5 py-2 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200"
                          >
                            Payment Under Verification
                          </button>
                        )}
                      </div>
                      {item.paymentStatus === 'pending' && (
                        <p className="rounded-lg bg-amber-50/80 px-2.5 py-1.5 text-[11px] font-medium text-amber-900">
                          After payment verification, we will send you the offer letter.
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenDetails(item)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenEnroll(item)}
                        className={`rounded-lg px-3 py-2 text-xs font-semibold text-white shadow-xs transition ${
                          item.isFree || Number(item.fee) === 0
                            ? 'bg-emerald-600 hover:bg-emerald-700'
                            : 'bg-indigo-600 hover:bg-indigo-700'
                        }`}
                      >
                        {item.isFree || Number(item.fee) === 0 ? 'Enroll Now (Free)' : 'Enroll Now'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <DetailModal
        item={detailItem}
        itemType="internship"
        onClose={() => setDetailItem(null)}
        onEnroll={handleOpenEnroll}
      />

      <EnrollmentModal
        key={enrollItem?._id || 'closed'}
        item={enrollItem}
        itemType="internship"
        onClose={() => {
          setEnrollItem(null)
          fetchInternships()
        }}
      />
    </section>
  )
}

export default InternshipsPage
