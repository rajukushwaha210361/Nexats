import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { useCheckout } from '../context/useCheckout'
import DetailModal from '../features/catalog/DetailModal'
import EnrollmentModal from '../features/catalog/EnrollmentModal'
import api from '../services/api'
import { ENDPOINTS } from '../services/endpoints'
import { formatINR } from '../utils/formatCurrency'

const CATEGORIES = ['All', 'PDF Notes', 'Project Kit', 'Bundle', 'Other']
const PRICING_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'free', label: 'Free' },
  { id: 'paid', label: 'Paid' },
]

function NotesPage() {
  const { isAuthenticated, isAdmin, isEmployee } = useAuth()
  const { startBuyNow } = useCheckout()
  const navigate = useNavigate()
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [pricingFilter, setPricingFilter] = useState('all')
  const [detailItem, setDetailItem] = useState(null)
  const [enrollItem, setEnrollItem] = useState(null)

  const fetchProducts = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await api.get(ENDPOINTS.notes.list)
      setProducts(data.notes || data.products || [])
    } catch (err) {
      setError(err.normalizedMessage || 'Failed to load notes and project kits.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    api
      .get(ENDPOINTS.notes.list)
      .then(({ data }) => {
        if (!cancelled) {
          setProducts(data.notes || data.products || [])
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.normalizedMessage || 'Failed to load notes and project kits.')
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

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return products.filter((item) => {
      const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory
      const matchesPricing =
        pricingFilter === 'all' ||
        (pricingFilter === 'free' && Boolean(item.isFree)) ||
        (pricingFilter === 'paid' && !item.isFree)
      const matchesSearch =
        !query ||
        item.title.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query)
      return matchesCategory && matchesPricing && matchesSearch
    })
  }, [products, search, selectedCategory, pricingFilter])

  const handleOpenEnroll = (item) => {
    setDetailItem(null)
    if (!isAuthenticated) {
      navigate('/login?redirect=/notes')
      return
    }
    if (item.isFree && item.driveLink) {
      window.open(item.driveLink, '_blank', 'noopener,noreferrer')
      return
    }
    startBuyNow(item, 'product')
  }

  return (
    <section className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            Learning Store
          </span>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Notes &amp; Project Kits
          </h1>
          <p className="max-w-2xl text-slate-600">
            Curated PDF study notes, starter codebases, and complete project kits to speed up your
            learning.
          </p>
        </div>

        <div className="w-full sm:w-72">
          <label htmlFor="notes-search" className="sr-only">
            Search notes and project kits
          </label>
          <input
            id="notes-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes or kits..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                selectedCategory === category
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              {category}
            </button>
          ))}
        </div>
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          {PRICING_FILTERS.map((pf) => (
            <button
              key={pf.id}
              type="button"
              onClick={() => setPricingFilter(pf.id)}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                pricingFilter === pf.id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {pf.label}
            </button>
          ))}
        </div>
      </div>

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
                <div className="h-4 w-4/5 rounded bg-slate-100" />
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
            onClick={fetchProducts}
            className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
          >
            Try Again
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <h2 className="text-lg font-semibold text-slate-900">No resources found</h2>
          <p className="mt-1 text-sm text-slate-500">
            {products.length === 0
              ? 'New PDF notes and project kits will be available here soon.'
              : 'Try adjusting your search or category filter.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <article
              key={item._id}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-indigo-200 hover:shadow-md"
            >
              <span className="inline-flex w-fit items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                {item.category}
              </span>

              <h2 className="mt-4 text-lg font-bold tracking-tight text-slate-900">{item.title}</h2>
              <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600">
                {item.description}
              </p>

              <div className="mt-auto pt-6">
                <div className="mb-4 flex items-baseline justify-between border-t border-slate-100 pt-4">
                  <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Price
                  </span>
                  {item.isFree ? (
                    <span className="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                      FREE
                    </span>
                  ) : (
                    <span className="text-2xl font-bold text-slate-900">{formatINR(item.price)}</span>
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
                  ) : item.isFree ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDetailItem(item)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                      >
                        Details
                      </button>
                      {isAuthenticated && item.driveLink ? (
                        <a
                          href={item.driveLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700"
                        >
                          Get Free Notes
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => navigate('/login?redirect=/notes')}
                          className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700"
                        >
                          Login to Access
                        </button>
                      )}
                    </div>
                  ) : item.paymentStatus === 'verified' && item.driveLink ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDetailItem(item)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                      >
                        Details
                      </button>
                      <a
                        href={item.driveLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700"
                      >
                        Open Drive Link
                      </a>
                    </div>
                  ) : item.paymentStatus === 'pending' ? (
                    <div className="space-y-2">
                      <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800">
                        Payment Verification Pending — Drive link will unlock once verified.
                      </div>
                      <button
                        type="button"
                        onClick={() => setDetailItem(item)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                      >
                        Details
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDetailItem(item)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!isAuthenticated) {
                            navigate('/login')
                            return
                          }
                          startBuyNow(item, 'product')
                        }}
                        className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700"
                      >
                        Buy Now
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
        itemType="product"
        onClose={() => setDetailItem(null)}
        onEnroll={handleOpenEnroll}
      />

      <EnrollmentModal
        key={enrollItem?._id || 'closed'}
        item={enrollItem}
        itemType="product"
        onClose={() => setEnrollItem(null)}
      />
    </section>
  )
}

export default NotesPage
