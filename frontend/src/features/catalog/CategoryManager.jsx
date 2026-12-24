import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import ConfirmModal from '../../components/ConfirmModal'
import { useAuth } from '../../context/useAuth'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'

const EMPTY_CAT = { name: '', slug: '', description: '', order: '0', isActive: true }

function CategoryManager({ onChanged }) {
  const { isAdmin } = useAuth()
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(EMPTY_CAT)
  const [editingId, setEditingId] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  const listEndpoint = isAdmin ? ENDPOINTS.internships.categories : ENDPOINTS.employee.categories

  const fetchCategories = useCallback(() => {
    setLoading(true)
    api
      .get(listEndpoint, { params: { includeInactive: 'true' } })
      .then(({ data }) => {
        setCategories(data.categories || [])
        setError('')
      })
      .catch((err) => setError(err.normalizedMessage || 'Failed to load categories.'))
      .finally(() => setLoading(false))
  }, [listEndpoint])

  useEffect(() => {
    let cancelled = false
    api
      .get(listEndpoint, { params: { includeInactive: 'true' } })
      .then(({ data }) => {
        if (!cancelled) setCategories(data.categories || [])
      })
      .catch((err) => {
        if (!cancelled) setError(err.normalizedMessage || 'Failed to load categories.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [listEndpoint])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    setFeedback('')
    try {
      const payload = {
        name: form.name.trim(),
        slug: form.slug.trim() || undefined,
        description: form.description.trim(),
        order: Number(form.order) || 0,
        isActive: Boolean(form.isActive),
      }
      if (editingId) {
        const url = isAdmin
          ? ENDPOINTS.internships.categoryDetail(editingId)
          : ENDPOINTS.employee.categoryDetail(editingId)
        await api.patch(url, payload)
        setFeedback('Category updated.')
        toast.success('Category updated successfully.')
      } else {
        await api.post(listEndpoint, payload)
        setFeedback('Category created.')
        toast.success('Category created successfully.')
      }
      setEditingId('')
      setForm(EMPTY_CAT)
      fetchCategories()
      if (onChanged) onChanged()
    } catch (err) {
      const msg = err.normalizedMessage || 'Failed to save category.'
      setError(msg)
      toast.error(msg)
    } finally {
      setSaving(false)
    }
  }

  const handleToggle = async (cat) => {
    try {
      const url = isAdmin
        ? ENDPOINTS.internships.categoryDetail(cat._id)
        : ENDPOINTS.employee.categoryDetail(cat._id)
      await api.patch(url, { isActive: !cat.isActive })
      toast.success(`Category "${cat.name}" ${!cat.isActive ? 'enabled' : 'disabled'}.`)
      fetchCategories()
      if (onChanged) onChanged()
    } catch (err) {
      const msg = err.normalizedMessage || 'Failed to update status.'
      setError(msg)
      toast.error(msg)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const url = isAdmin
        ? ENDPOINTS.internships.categoryDetail(deleteTarget._id)
        : ENDPOINTS.employee.categoryDetail(deleteTarget._id)
      await api.delete(url)
      const msg = `Deleted category "${deleteTarget.name}" successfully.`
      setFeedback(msg)
      toast.success(msg)
      setDeleteTarget(null)
      fetchCategories()
      if (onChanged) onChanged()
    } catch (err) {
      const msg = err.normalizedMessage || 'Failed to delete category.'
      setError(msg)
      toast.error(msg)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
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

      <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">
            {editingId ? 'Edit Category' : 'Add Internship Category'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId('')
                setForm(EMPTY_CAT)
              }}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <input
            type="text"
            required
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            placeholder="Name (e.g., MERN Stack)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={form.slug}
            onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
            placeholder="Slug (auto if blank)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            value={form.order}
            onChange={(e) => setForm((p) => ({ ...p, order: e.target.value }))}
            placeholder="Display Order"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving ? 'Saving...' : editingId ? 'Update Category' : 'Add Category'}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <input
            type="text"
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="Short description (optional)"
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
              className="rounded border-slate-300 text-indigo-600"
            />
            <span>Active (visible in student filter)</span>
          </label>
        </div>
      </form>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="p-6 text-center text-sm text-slate-500">Loading categories...</div>
        ) : categories.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No categories yet. Add categories like MERN Stack, Web Development, Java, or AI / ML.
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Slug</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {categories.map((cat) => (
                <tr key={cat._id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 text-slate-600">{cat.order ?? 0}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{cat.name}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{cat.slug}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                        cat.isActive
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {cat.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(cat._id)
                          setForm({
                            name: cat.name,
                            slug: cat.slug,
                            description: cat.description || '',
                            order: String(cat.order ?? 0),
                            isActive: Boolean(cat.isActive),
                          })
                        }}
                        className="rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggle(cat)}
                        className="rounded bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-100"
                      >
                        {cat.isActive ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(cat)}
                        className="rounded bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Category"
        message={`Are you sure you want to delete category "${deleteTarget?.name}"? Internships using it will be unlinked.`}
        confirmText="Delete Category"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}

export default CategoryManager
