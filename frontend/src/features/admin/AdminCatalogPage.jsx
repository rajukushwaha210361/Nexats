import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import ConfirmModal from '../../components/ConfirmModal'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'
import { formatINR } from '../../utils/formatCurrency'
import WeeklyTasksManager from '../assignments/WeeklyTasksManager'
import CategoryManager from '../catalog/CategoryManager'

const PRODUCT_CATEGORIES = ['PDF Notes', 'Project Kit', 'Bundle', 'Other']

const buildWeekBoxes = (count, existing = []) => {
  const n = Math.min(52, Math.max(1, Number(count) || 4))
  const byWeek = new Map(existing.map((w) => [Number(w.weekNumber), w]))
  return Array.from({ length: n }, (_, idx) => {
    const weekNumber = idx + 1
    const found = byWeek.get(weekNumber)
    return {
      weekNumber,
      title: found?.title || '',
      description: found?.description || '',
      todoText: found?.todoText ?? (Array.isArray(found?.todoItems) ? found.todoItems.join('\n') : ''),
      timeManagement: found?.timeManagement || '',
      resourceUrl: found?.resourceUrl || '',
    }
  })
}

const EMPTY_INTERNSHIP = {
  title: '',
  domain: '',
  categoryName: '',
  duration: '4 Weeks',
  durationWeeks: '4',
  isFree: false,
  fee: '',
  isActive: true,
}

const EMPTY_PRODUCT = {
  title: '',
  category: 'PDF Notes',
  description: '',
  isFree: false,
  price: '',
  driveLink: '',
  isActive: true,
}

function AdminCatalogPage() {
  const [tab, setTab] = useState('internships') // 'internships' | 'products'
  const [refreshKey, setRefreshKey] = useState(0)
  const [internships, setInternships] = useState([])
  const [categories, setCategories] = useState([])
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  const [editingId, setEditingId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [internshipForm, setInternshipForm] = useState(EMPTY_INTERNSHIP)
  const [weekBoxes, setWeekBoxes] = useState(() => buildWeekBoxes(4))
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null) // { type, item }
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      api.get(ENDPOINTS.admin.internships, { params: { includeInactive: 'true' } }),
      api.get(ENDPOINTS.admin.products, { params: { includeInactive: 'true' } }),
      api.get(ENDPOINTS.internships.categories, { params: { includeInactive: 'true' } }),
    ])
      .then(([intRes, prodRes, catRes]) => {
        if (!cancelled) {
          setInternships(intRes.data.internships || [])
          setProducts(prodRes.data.products || [])
          setCategories(catRes.data.categories || [])
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.normalizedMessage || 'Failed to load catalog items.')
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
  }, [refreshKey])

  const openCreate = () => {
    setEditingId(null)
    setInternshipForm(EMPTY_INTERNSHIP)
    setWeekBoxes(buildWeekBoxes(4))
    setProductForm(EMPTY_PRODUCT)
    setError('')
    setFeedback('')
    setShowForm(true)
  }

  const openEditInternship = async (item) => {
    setTab('internships')
    setEditingId(item._id)
    const weeksCount = item.durationWeeks || 4
    setInternshipForm({
      title: item.title || '',
      domain: item.domain || '',
      categoryName: item.categoryId?.name || item.domain || '',
      duration: item.duration || `${weeksCount} Weeks`,
      durationWeeks: String(weeksCount),
      isFree: Boolean(item.isFree) || Number(item.fee) === 0,
      fee: Boolean(item.isFree) || Number(item.fee) === 0 ? '0' : String(item.fee ?? ''),
      isActive: Boolean(item.isActive),
    })
    setWeekBoxes(buildWeekBoxes(weeksCount))
    setError('')
    setFeedback('')
    setShowForm(true)
    try {
      const { data } = await api.get(ENDPOINTS.assignments.weeklyTasks(item._id))
      setWeekBoxes(buildWeekBoxes(weeksCount, data.weeks || []))
    } catch {
      // Keep blank week boxes if fetch fails
    }
  }

  const openEditProduct = (item) => {
    setTab('products')
    setEditingId(item._id)
    setProductForm({
      title: item.title || '',
      category: item.category || 'PDF Notes',
      description: item.description || '',
      isFree: Boolean(item.isFree),
      price: item.isFree ? '0' : String(item.price ?? ''),
      driveLink: item.driveLink || item.fileUrl || '',
      isActive: Boolean(item.isActive),
    })
    setError('')
    setFeedback('')
    setShowForm(true)
  }

  const handleSaveInternship = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    setFeedback('')
    try {
      const weeksCount = Math.min(52, Math.max(1, Number(internshipForm.durationWeeks) || 4))
      const syllabus = weekBoxes
        .map((w) => w.title.trim())
        .filter(Boolean)

      const payload = {
        title: internshipForm.title.trim(),
        domain: internshipForm.domain.trim() || internshipForm.categoryName.trim() || 'Technology',
        categoryName: internshipForm.categoryName.trim(),
        duration: internshipForm.duration.trim() || `${weeksCount} Weeks`,
        durationWeeks: weeksCount,
        isFree: Boolean(internshipForm.isFree),
        fee: internshipForm.isFree ? 0 : Number(internshipForm.fee),
        syllabus,
        isActive: internshipForm.isActive,
      }

      let savedId = editingId
      if (editingId) {
        await api.put(ENDPOINTS.admin.internshipDetail(editingId), payload)
      } else {
        const { data } = await api.post(ENDPOINTS.admin.internships, payload)
        savedId = data.internship?._id
      }

      if (savedId) {
        await api.put(ENDPOINTS.assignments.weeklyTasks(savedId), {
          weeks: weekBoxes.map((w) => ({
            weekNumber: w.weekNumber,
            title: w.title.trim(),
            description: w.description.trim(),
            todoItems: String(w.todoText || '')
              .split(/\r?\n/)
              .map((line) => line.trim())
              .filter(Boolean),
            timeManagement: w.timeManagement.trim(),
            resourceUrl: w.resourceUrl.trim(),
            isActive: true,
          })),
        })
      }

      const msg = editingId
        ? 'Internship & weekly tasks updated successfully.'
        : 'Internship & weekly tasks created successfully.'
      setFeedback(msg)
      toast.success(msg)
      setShowForm(false)
      setEditingId(null)
      setRefreshKey((k) => k + 1)
    } catch (err) {
      const msg = err.normalizedMessage || 'Failed to save internship.'
      setError(msg)
      toast.error(msg)
    } finally {
      setSaving(false)
    }
  }

  const handleSaveProduct = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    setFeedback('')
    const isFree = Boolean(productForm.isFree)
    const numericPrice = isFree ? 0 : Number(productForm.price)
    if (!isFree && (!Number.isFinite(numericPrice) || numericPrice <= 0)) {
      const msg = 'Paid notes must have a valid price greater than ₹0.'
      setError(msg)
      toast.error(msg)
      setSaving(false)
      return
    }
    const driveLink = productForm.driveLink.trim()
    try {
      const parsed = new URL(driveLink)
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        throw new Error('Invalid protocol')
      }
    } catch {
      const msg = 'Please enter a valid Google Drive or file URL (https://...).'
      setError(msg)
      toast.error(msg)
      setSaving(false)
      return
    }
    try {
      const payload = {
        title: productForm.title.trim(),
        category: productForm.category,
        description: productForm.description.trim(),
        isFree,
        price: numericPrice,
        driveLink,
        fileUrl: driveLink,
        isActive: productForm.isActive,
      }

      if (editingId) {
        await api.put(ENDPOINTS.admin.productDetail(editingId), payload)
        setFeedback('Note / Product updated successfully.')
        toast.success('Note updated successfully.')
      } else {
        await api.post(ENDPOINTS.admin.products, payload)
        setFeedback('Note / Product created successfully.')
        toast.success('Note created successfully.')
      }
      setShowForm(false)
      setEditingId(null)
      setRefreshKey((k) => k + 1)
    } catch (err) {
      const msg = err.normalizedMessage || 'Failed to save product.'
      setError(msg)
      toast.error(msg)
    } finally {
      setSaving(false)
    }
  }

  const handleToggleActive = async (type, item) => {
    setError('')
    setFeedback('')
    try {
      const url =
        type === 'internship'
          ? ENDPOINTS.admin.internshipDetail(item._id)
          : ENDPOINTS.admin.productDetail(item._id)
      await api.patch(url, { isActive: !item.isActive })
      setFeedback(`${item.title} marked as ${!item.isActive ? 'active' : 'inactive'}.`)
      setRefreshKey((k) => k + 1)
    } catch (err) {
      setError(err.normalizedMessage || 'Failed to toggle active status.')
    }
  }

  const handleDelete = (type, item) => {
    setDeleteTarget({ type, item })
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    const { type, item } = deleteTarget
    setDeleting(true)
    setError('')
    setFeedback('')
    try {
      const url =
        type === 'internship'
          ? ENDPOINTS.admin.internshipDetail(item._id)
          : ENDPOINTS.admin.productDetail(item._id)
      await api.delete(url)
      const msg = `Deleted "${item.title}" successfully.`
      setFeedback(msg)
      toast.success(msg)
      setDeleteTarget(null)
      setRefreshKey((k) => k + 1)
    } catch (err) {
      const msg = err.normalizedMessage || 'Failed to delete item.'
      setError(msg)
      toast.error(msg)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Internships &amp; Notes Manager
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Create, edit, activate, or remove internships, PDF notes, and project kits.
          </p>
        </div>

        {(tab === 'internships' || tab === 'products') && (
          <button
            type="button"
            onClick={openCreate}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
          >
            + Add {tab === 'internships' ? 'Internship' : 'Product'}
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => {
            setTab('internships')
            setShowForm(false)
          }}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
            tab === 'internships'
              ? 'border-indigo-600 text-indigo-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Internships ({internships.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('categories')
            setShowForm(false)
          }}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
            tab === 'categories'
              ? 'border-indigo-600 text-indigo-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Manage Categories ({categories.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('weekly-tasks')
            setShowForm(false)
          }}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
            tab === 'weekly-tasks'
              ? 'border-indigo-600 text-indigo-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Weekly Tasks
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('products')
            setShowForm(false)
          }}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
            tab === 'products'
              ? 'border-indigo-600 text-indigo-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Notes &amp; Kits ({products.length})
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {showForm && tab === 'internships' && (
        <form
          onSubmit={handleSaveInternship}
          className="space-y-4 rounded-xl border border-indigo-200 bg-white p-6 shadow-xs"
        >
          <h2 className="text-lg font-semibold text-slate-900">
            {editingId ? 'Edit Internship' : 'New Internship'}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Title *</label>
              <input
                type="text"
                required
                value={internshipForm.title}
                onChange={(e) => setInternshipForm({ ...internshipForm, title: e.target.value })}
                placeholder="Full Stack Web Development Internship"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Category * (type new or pick existing)
              </label>
              <input
                type="text"
                required
                list="admin-internship-categories"
                value={internshipForm.categoryName}
                onChange={(e) =>
                  setInternshipForm({
                    ...internshipForm,
                    categoryName: e.target.value,
                    domain: e.target.value,
                  })
                }
                placeholder="e.g., MERN Stack, Java, AI/ML"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
              <datalist id="admin-internship-categories">
                {categories.map((c) => (
                  <option key={c._id} value={c.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Domain *</label>
              <input
                type="text"
                required
                value={internshipForm.domain}
                onChange={(e) => setInternshipForm({ ...internshipForm, domain: e.target.value })}
                placeholder="Web Development"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Duration (Weeks) *
              </label>
              <input
                type="number"
                min="1"
                max="52"
                required
                value={internshipForm.durationWeeks}
                onChange={(e) => {
                  const val = e.target.value
                  setInternshipForm({
                    ...internshipForm,
                    durationWeeks: val,
                    duration: val ? `${val} Weeks` : internshipForm.duration,
                  })
                  if (Number(val) >= 1 && Number(val) <= 52) {
                    setWeekBoxes((prev) => buildWeekBoxes(val, prev))
                  }
                }}
                placeholder="4"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Duration Label *</label>
              <input
                type="text"
                required
                value={internshipForm.duration}
                onChange={(e) =>
                  setInternshipForm({ ...internshipForm, duration: e.target.value })
                }
                placeholder="4 Weeks"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="block text-xs font-medium text-slate-700">Fee (₹) *</label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-emerald-700">
                  <input
                    type="checkbox"
                    checked={Boolean(internshipForm.isFree)}
                    onChange={(e) => {
                      const checked = e.target.checked
                      setInternshipForm({
                        ...internshipForm,
                        isFree: checked,
                        fee: checked ? '0' : internshipForm.fee === '0' ? '' : internshipForm.fee,
                      })
                    }}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  Free Internship
                </label>
              </div>
              <input
                type="number"
                min={internshipForm.isFree ? '0' : '1'}
                required
                disabled={Boolean(internshipForm.isFree)}
                value={internshipForm.isFree ? '0' : internshipForm.fee}
                onChange={(e) => setInternshipForm({ ...internshipForm, fee: e.target.value })}
                placeholder={internshipForm.isFree ? '0 (FREE)' : '499'}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 disabled:bg-slate-100 disabled:text-slate-500"
              />
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Week-Wise Syllabus &amp; Tasks ({weekBoxes.length} Weeks)
              </label>
              <span className="text-xs text-slate-500">
                Each week saves directly to the student dashboard
              </span>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {weekBoxes.map((box) => (
                <div
                  key={box.weekNumber}
                  className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <span className="inline-flex rounded-full bg-indigo-600 px-2.5 py-0.5 text-xs font-bold text-white">
                    Week {box.weekNumber}
                  </span>
                  <input
                    type="text"
                    value={box.title}
                    onChange={(e) =>
                      setWeekBoxes((prev) =>
                        prev.map((w) =>
                          w.weekNumber === box.weekNumber ? { ...w, title: e.target.value } : w,
                        ),
                      )
                    }
                    placeholder={`Week ${box.weekNumber} Task Title / Module`}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  />
                  <textarea
                    rows={2}
                    value={box.description}
                    onChange={(e) =>
                      setWeekBoxes((prev) =>
                        prev.map((w) =>
                          w.weekNumber === box.weekNumber
                            ? { ...w, description: e.target.value }
                            : w,
                        ),
                      )
                    }
                    placeholder="Task description & deliverables..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  />
                  <textarea
                    rows={2}
                    value={box.todoText}
                    onChange={(e) =>
                      setWeekBoxes((prev) =>
                        prev.map((w) =>
                          w.weekNumber === box.weekNumber ? { ...w, todoText: e.target.value } : w,
                        ),
                      )
                    }
                    placeholder="To-Do checklist (one item per line)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={box.timeManagement}
                    onChange={(e) =>
                      setWeekBoxes((prev) =>
                        prev.map((w) =>
                          w.weekNumber === box.weekNumber
                            ? { ...w, timeManagement: e.target.value }
                            : w,
                        ),
                      )
                    }
                    placeholder="Time management (e.g., 8 hrs/week)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={internshipForm.isActive}
              onChange={(e) =>
                setInternshipForm({ ...internshipForm, isActive: e.target.checked })
              }
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Active (visible on public catalog)
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingId ? 'Update Internship' : 'Create Internship'}
            </button>
          </div>
        </form>
      )}

      {showForm && tab === 'products' && (
        <form
          onSubmit={handleSaveProduct}
          className="space-y-4 rounded-xl border border-indigo-200 bg-white p-6 shadow-xs"
        >
          <h2 className="text-lg font-semibold text-slate-900">
            {editingId ? 'Edit Product' : 'New Product'}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Title *</label>
              <input
                type="text"
                required
                value={productForm.title}
                onChange={(e) => setProductForm({ ...productForm, title: e.target.value })}
                placeholder="React Interview Cheat Sheet PDF"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Category *</label>
              <select
                value={productForm.category}
                onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={productForm.isFree}
                  onChange={(e) => {
                    const nextFree = e.target.checked
                    setProductForm({
                      ...productForm,
                      isFree: nextFree,
                      price: nextFree ? '0' : productForm.price === '0' ? '' : productForm.price,
                    })
                  }}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                <span>Free Notes (Price ₹0 — students can open the Google Drive link directly)</span>
              </label>
            </div>
            {!productForm.isFree && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Price (₹) *</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={productForm.price}
                  onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                  placeholder="199"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </div>
            )}
            <div className={productForm.isFree ? 'sm:col-span-2' : ''}>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Google Drive Link *
              </label>
              <input
                type="url"
                required
                value={productForm.driveLink}
                onChange={(e) => setProductForm({ ...productForm, driveLink: e.target.value })}
                placeholder="https://drive.google.com/..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Description *</label>
            <textarea
              rows={3}
              required
              value={productForm.description}
              onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
              placeholder="Summarize what's included in these notes or project kit..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={productForm.isActive}
              onChange={(e) => setProductForm({ ...productForm, isActive: e.target.checked })}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Active (visible on public store)
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingId ? 'Update Product' : 'Create Product'}
            </button>
          </div>
        </form>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {tab === 'categories' && (
        <CategoryManager onChanged={() => setRefreshKey((k) => k + 1)} />
      )}

      {tab === 'weekly-tasks' && <WeeklyTasksManager programs={internships} />}

      {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading catalog...</div>
        ) : tab === 'internships' ? (
          internships.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No internships yet. Click &quot;+ Add Internship&quot; to create one.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Title</th>
                    <th className="px-5 py-3">Domain</th>
                    <th className="px-5 py-3">Duration</th>
                    <th className="px-5 py-3">Fee</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {internships.map((item) => (
                    <tr key={item._id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-medium text-slate-900">{item.title}</td>
                      <td className="px-5 py-3.5 text-slate-600">{item.domain}</td>
                      <td className="px-5 py-3.5 text-slate-600">{item.duration}</td>
                      <td className="px-5 py-3.5 font-semibold text-slate-900">
                        {formatINR(item.fee)}
                      </td>
                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => handleToggleActive('internship', item)}
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                            item.isActive
                              ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                              : 'bg-slate-100 text-slate-600 ring-slate-200'
                          }`}
                        >
                          {item.isActive ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditInternship(item)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete('internship', item)}
                            className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : products.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No products yet. Click &quot;+ Add Product&quot; to create one.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Title</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Price</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-medium text-slate-900">{item.title}</td>
                    <td className="px-5 py-3.5 text-slate-600">{item.category}</td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {item.isFree ? (
                        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                          FREE
                        </span>
                      ) : (
                        formatINR(item.price)
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => handleToggleActive('product', item)}
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                          item.isActive
                            ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                            : 'bg-slate-100 text-slate-600 ring-slate-200'
                        }`}
                      >
                        {item.isActive ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEditProduct(item)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete('product', item)}
                          className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.type === 'internship' ? 'Internship' : 'Resource'}`}
        message={`Are you sure you want to delete "${deleteTarget?.item?.title}"? This action cannot be undone.`}
        confirmText="Delete"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </section>
  )
}

export default AdminCatalogPage
