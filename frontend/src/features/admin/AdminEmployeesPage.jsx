import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import ConfirmModal from '../../components/ConfirmModal'
import PasswordInput from '../../components/PasswordInput'
import { useAuth } from '../../context/useAuth'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'

const PERMISSION_META = [
  { key: 'manage_internships', label: 'Manage Internships', desc: 'Create & edit internship tracks' },
  { key: 'review_tasks', label: 'Review Tasks', desc: 'Create tasks & review student submissions' },
  { key: 'manage_notes', label: 'Manage Notes', desc: 'Manage PDF notes & project kits' },
  { key: 'manage_certificates', label: 'Manage Certificates', desc: 'Issue & list certificates' },
  { key: 'manage_tickets', label: 'Manage Tickets', desc: 'Reply & update support tickets' },
  { key: 'manage_careers', label: 'Manage Careers', desc: 'Post jobs & review job applicants' },
]

const ROLE_FILTERS = [
  { id: '', label: 'All Team' },
  { id: 'admin', label: 'Admins' },
  { id: 'employee', label: 'Employees' },
]

const ROLE_BADGE = {
  admin: 'bg-indigo-100 text-indigo-800',
  employee: 'bg-emerald-50 text-emerald-700',
  student: 'bg-slate-100 text-slate-700',
}

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  password: '',
  permissions: [],
  isActive: true,
}

function AdminEmployeesPage() {
  const { user: currentUser } = useAuth()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [form, setForm] = useState(EMPTY_FORM)
  const [editingId, setEditingId] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const loadUsers = useCallback(() => {
    setLoading(true)
    const params = {}
    if (search.trim()) params.search = search.trim()
    if (roleFilter) params.role = roleFilter

    api
      .get(ENDPOINTS.admin.users, { params })
      .then(({ data }) => {
        const teamOnly = (data.users || []).filter((u) => u.role === 'admin' || u.role === 'employee')
        setUsers(teamOnly)
        setError('')
      })
      .catch((err) => {
        setError(err.normalizedMessage || 'Failed to load users.')
      })
      .finally(() => setLoading(false))
  }, [search, roleFilter])

  useEffect(() => {
    let cancelled = false
    const params = {}
    if (search.trim()) params.search = search.trim()
    if (roleFilter) params.role = roleFilter

    api
      .get(ENDPOINTS.admin.users, { params })
      .then(({ data }) => {
        if (!cancelled) {
          const teamOnly = (data.users || []).filter((u) => u.role === 'admin' || u.role === 'employee')
          setUsers(teamOnly)
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.normalizedMessage || 'Failed to load users.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [search, roleFilter])

  const togglePermission = (key) => {
    setForm((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(key)
        ? prev.permissions.filter((p) => p !== key)
        : [...prev.permissions, key],
    }))
  }

  const startEdit = (emp) => {
    setEditingId(emp.id)
    setForm({
      name: emp.name,
      email: emp.email,
      phone: emp.phone || '',
      password: '',
      permissions: emp.permissions || [],
      isActive: emp.isActive !== false,
    })
    setFeedback('')
    setError('')
  }

  const cancelEdit = () => {
    setEditingId('')
    setForm(EMPTY_FORM)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setError('')
    setFeedback('')
    try {
      if (editingId) {
        await api.patch(ENDPOINTS.admin.employeeDetail(editingId), {
          name: form.name.trim(),
          phone: form.phone.trim(),
          permissions: form.permissions,
          isActive: form.isActive,
          ...(form.password ? { password: form.password } : {}),
        })
        setFeedback('Employee account & permissions updated.')
        toast.success('Employee account updated successfully.')
      } else {
        await api.post(ENDPOINTS.admin.employees, {
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          password: form.password,
          permissions: form.permissions,
          isActive: form.isActive,
        })
        setFeedback('Employee account created successfully.')
        toast.success('Employee account created successfully.')
      }
      cancelEdit()
      loadUsers()
    } catch (err) {
      const msg = err.normalizedMessage || 'Failed to save employee.'
      setError(msg)
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  const handleToggleActive = async (targetUser) => {
    setError('')
    setFeedback('')
    try {
      await api.patch(ENDPOINTS.admin.userStatus(targetUser.id), {
        isActive: !targetUser.isActive,
      })
      const msg = targetUser.isActive
        ? `${targetUser.name} has been deactivated and blocked from login.`
        : `${targetUser.name} has been reactivated.`
      setFeedback(msg)
      toast.success(msg)
      loadUsers()
    } catch (err) {
      const msg = err.normalizedMessage || 'Failed to update account status.'
      setError(msg)
      toast.error(msg)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    setError('')
    setFeedback('')
    try {
      await api.delete(ENDPOINTS.admin.userDetail(deleteTarget.id))
      const msg = `Deleted ${deleteTarget.role} account (${deleteTarget.email}) successfully.`
      setFeedback(msg)
      toast.success(msg)
      setDeleteTarget(null)
      loadUsers()
    } catch (err) {
      const msg = err.normalizedMessage || 'Failed to delete account.'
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
          <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
            Admin Only • RBAC
          </span>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Manage Users, Employees &amp; Permissions
          </h1>
          <p className="text-sm text-slate-600">
            Create staff accounts, assign employee permissions, or activate/deactivate and delete
            students, employees, or other admin accounts.
          </p>
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name or email..."
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
        />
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

      {/* Create / Edit Employee Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            {editingId ? 'Edit Employee Account' : 'Create New Employee'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={cancelEdit}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Full Name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="Priya Mehta"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Work Email *</label>
            <input
              type="email"
              required
              disabled={Boolean(editingId)}
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              placeholder="employee@nexats.in"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Phone</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              placeholder="+91 98XXXXXX10"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">
              {editingId ? 'Reset Password (optional)' : 'Initial Password *'}
            </label>
            <PasswordInput
              required={!editingId}
              minLength={6}
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
              placeholder="Min 6 characters"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Assign Employee Module Permissions
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PERMISSION_META.map((perm) => {
              const checked = form.permissions.includes(perm.key)
              return (
                <label
                  key={perm.key}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-xs transition ${
                    checked
                      ? 'border-indigo-400 bg-indigo-50/70 text-indigo-950'
                      : 'border-slate-200 bg-slate-50/50 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => togglePermission(perm.key)}
                    className="mt-0.5 rounded border-slate-300 text-indigo-600"
                  />
                  <span>
                    <span className="block font-semibold">{perm.label}</span>
                    <span className="text-[11px] text-slate-500">{perm.desc}</span>
                  </span>
                </label>
              )
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
              className="rounded border-slate-300 text-emerald-600"
            />
            <span>Account Active (can sign in)</span>
          </label>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {submitting
              ? 'Saving...'
              : editingId
                ? 'Update Employee'
                : 'Create Employee Account'}
          </button>
        </div>
      </form>

      {/* Role Filter Pills + Unified Accounts Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">
            Accounts ({users.length})
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {ROLE_FILTERS.map((rf) => (
              <button
                key={rf.id || 'all'}
                type="button"
                onClick={() => setRoleFilter(rf.id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  roleFilter === rf.id
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {rf.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading accounts...</div>
        ) : users.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No matching accounts found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">User</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Permissions</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const isSelf = currentUser?.id === u.id
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">
                          {u.name}{' '}
                          {isSelf && (
                            <span className="ml-1 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                              You
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                        {u.phone && <p className="text-xs text-slate-400">{u.phone}</p>}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                            ROLE_BADGE[u.role] || ROLE_BADGE.student
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        {u.role === 'admin' ? (
                          <span className="text-xs font-medium text-indigo-700">Full Access</span>
                        ) : u.role === 'student' ? (
                          <span className="text-xs text-slate-400">Student Portal</span>
                        ) : u.permissions.length === 0 ? (
                          <span className="text-xs text-slate-400">No permissions assigned</span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {u.permissions.map((p) => (
                              <span
                                key={p}
                                className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700"
                              >
                                {p}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            u.isActive
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {u.isActive ? 'Active' : 'Blocked'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          {u.role === 'employee' && (
                            <button
                              type="button"
                              onClick={() => startEdit(u)}
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              Edit
                            </button>
                          )}
                          {!isSelf && u.role !== 'admin' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleToggleActive(u)}
                                className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                                  u.isActive
                                    ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                                    : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                }`}
                              >
                                {u.isActive ? 'Deactivate' : 'Activate'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(u)}
                                className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                              >
                                Delete
                              </button>
                            </>
                          ) : u.role === 'admin' ? (
                            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                              Locked
                            </span>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.role || 'User'} Account`}
        message={`Are you sure you want to permanently delete "${deleteTarget?.name}" (${deleteTarget?.email})? This action cannot be undone.`}
        confirmText="Delete Account"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </section>
  )
}

export default AdminEmployeesPage
