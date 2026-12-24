import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Briefcase, ExternalLink, Pencil, Plus, Trash2, Users, X } from 'lucide-react'
import ConfirmModal from '../../components/ConfirmModal'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'

const JOB_TYPES = ['Full-Time', 'Part-Time', 'Internship', 'Contract']
const APP_STATUSES = ['applied', 'shortlisted', 'interview', 'hired', 'rejected']

const STATUS_BADGE = {
  applied: 'bg-slate-100 text-slate-700',
  shortlisted: 'bg-indigo-100 text-indigo-800',
  interview: 'bg-amber-100 text-amber-800',
  hired: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-red-100 text-red-700',
}

const EMPTY_JOB = {
  title: '',
  department: 'Engineering',
  location: 'Remote',
  jobType: 'Full-Time',
  experience: 'Fresher',
  salaryRange: '',
  deadline: '',
  description: '',
  requirementsText: '',
  isActive: true,
}

function AdminCareersPage() {
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingJobId, setEditingJobId] = useState('')
  const [form, setForm] = useState(EMPTY_JOB)
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const [appsJob, setAppsJob] = useState(null)
  const [applications, setApplications] = useState([])
  const [appsLoading, setAppsLoading] = useState(false)

  const loadJobs = useCallback(() => {
    setRefreshKey((k) => k + 1)
  }, [])

  useEffect(() => {
    let cancelled = false
    api
      .get(ENDPOINTS.careers.adminJobs)
      .then(({ data }) => {
        if (!cancelled) setJobs(data.jobs || [])
      })
      .catch((err) => {
        if (!cancelled) toast.error(err.normalizedMessage || 'Failed to load job postings.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [refreshKey])

  const openCreateModal = () => {
    setEditingJobId('')
    setForm(EMPTY_JOB)
    setModalOpen(true)
  }

  const openEditModal = (job) => {
    setEditingJobId(job._id)
    setForm({
      title: job.title || '',
      department: job.department || 'Engineering',
      location: job.location || 'Remote',
      jobType: job.jobType || 'Full-Time',
      experience: job.experience || 'Fresher',
      salaryRange: job.salaryRange || '',
      deadline: job.deadline ? new Date(job.deadline).toISOString().slice(0, 10) : '',
      description: job.description || '',
      requirementsText: (job.requirements || []).join('\n'),
      isActive: job.isActive !== false,
    })
    setModalOpen(true)
  }

  const handleSaveJob = async (e) => {
    e.preventDefault()
    setSaving(true)
    const payload = {
      title: form.title,
      department: form.department,
      location: form.location,
      jobType: form.jobType,
      experience: form.experience,
      salaryRange: form.salaryRange,
      deadline: form.deadline || null,
      description: form.description,
      requirements: form.requirementsText
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean),
      isActive: form.isActive,
    }

    try {
      if (editingJobId) {
        await api.put(ENDPOINTS.careers.adminJobDetail(editingJobId), payload)
        toast.success('Job posting updated successfully.')
      } else {
        await api.post(ENDPOINTS.careers.adminJobs, payload)
        toast.success('Job posting created successfully.')
      }
      setModalOpen(false)
      setEditingJobId('')
      setForm(EMPTY_JOB)
      loadJobs()
    } catch (err) {
      toast.error(err.normalizedMessage || 'Failed to save job posting.')
    } finally {
      setSaving(false)
    }
  }

  const handleToggleStatus = async (job) => {
    try {
      await api.put(ENDPOINTS.careers.adminJobDetail(job._id), {
        isActive: !job.isActive,
      })
      toast.success(job.isActive ? 'Job marked as Closed.' : 'Job marked as Active.')
      loadJobs()
    } catch (err) {
      toast.error(err.normalizedMessage || 'Failed to update job status.')
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await api.delete(ENDPOINTS.careers.adminJobDetail(deleteTarget._id))
      toast.success(`Deleted "${deleteTarget.title}" and its applications.`)
      setDeleteTarget(null)
      if (appsJob?._id === deleteTarget._id) {
        setAppsJob(null)
        setApplications([])
      }
      loadJobs()
    } catch (err) {
      toast.error(err.normalizedMessage || 'Failed to delete job.')
    } finally {
      setDeleting(false)
    }
  }

  const openApplicants = async (job) => {
    setAppsJob(job)
    setAppsLoading(true)
    try {
      const { data } = await api.get(ENDPOINTS.careers.adminJobApplications(job._id))
      setApplications(data.applications || [])
    } catch (err) {
      toast.error(err.normalizedMessage || 'Failed to load applicants.')
    } finally {
      setAppsLoading(false)
    }
  }

  const handleStatusChange = async (appId, newStatus) => {
    try {
      const { data } = await api.patch(ENDPOINTS.careers.adminApplicationStatus(appId), {
        status: newStatus,
      })
      setApplications((prev) =>
        prev.map((app) => (app._id === appId ? { ...app, status: data.application.status } : app)),
      )
      toast.success(`Applicant status updated to "${newStatus}".`)
    } catch (err) {
      toast.error(err.normalizedMessage || 'Failed to update applicant status.')
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Careers &amp; Jobs Manager
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Post open positions, manage requirements, and review candidate applications.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Post New Job
        </button>
      </div>

      {/* Jobs Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading job postings...</div>
        ) : jobs.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            <Briefcase className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            No job postings yet. Click &quot;Post New Job&quot; to publish your first opening.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Type &amp; Location</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Applicants</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {jobs.map((job) => (
                  <tr key={job._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-900">{job.title}</p>
                      <p className="text-xs text-slate-500">
                        {job.department} • {job.experience || 'Fresher'}
                        {job.salaryRange ? ` • ${job.salaryRange}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">{job.jobType}</span>
                      <span className="block text-slate-500">{job.location}</span>
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(job)}
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                          job.isActive
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                        }`}
                      >
                        {job.isActive ? 'Active' : 'Closed'}
                      </button>
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => openApplicants(job)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        <Users className="h-3.5 w-3.5" />
                        {job.applicantCount || 0} View
                      </button>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(job)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(job)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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

      {/* Post / Edit Job Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSaveJob}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                {editingJobId ? 'Edit Job Posting' : 'Post New Job'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                placeholder="Job Title *"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
              />
              <input
                required
                placeholder="Department (e.g., Engineering)"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="Location (e.g., Remote / Delhi)"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={form.jobType}
                onChange={(e) => setForm({ ...form, jobType: e.target.value })}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {JOB_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
              <input
                placeholder="Experience (e.g., Fresher, 0-1 yrs)"
                value={form.experience}
                onChange={(e) => setForm({ ...form, experience: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                placeholder="Salary / Stipend Range (optional)"
                value={form.salaryRange}
                onChange={(e) => setForm({ ...form, salaryRange: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="date"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <textarea
              required
              rows={3}
              placeholder="Role Description *"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Requirements &amp; Skills (one per line)
              </label>
              <textarea
                rows={4}
                placeholder={'React & Node.js fundamentals\nStrong problem-solving skills\nGood communication'}
                value={form.requirementsText}
                onChange={(e) => setForm({ ...form, requirementsText: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              Active (visible on public Careers page)
            </label>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {saving ? 'Saving...' : editingJobId ? 'Save Changes' : 'Publish Job'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Applicants Drawer */}
      {appsJob && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs"
          onClick={() => setAppsJob(null)}
        >
          <div
            className="flex h-full w-full max-w-3xl flex-col overflow-y-auto bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Applicants: {appsJob.title}
                </h2>
                <p className="text-xs text-slate-500">
                  {applications.length} application{applications.length === 1 ? '' : 's'} received
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAppsJob(null)}
                aria-label="Close applicants drawer"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-6">
              {appsLoading ? (
                <p className="text-sm text-slate-500">Loading applicants...</p>
              ) : applications.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                  No applications submitted for this role yet.
                </div>
              ) : (
                applications.map((app) => (
                  <div
                    key={app._id}
                    className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-bold text-slate-900">{app.fullName}</p>
                        <p className="text-xs text-slate-600">
                          {app.applicantEmail}
                          {app.phone ? ` • ${app.phone}` : ''}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          Applied {new Date(app.createdAt).toLocaleString()}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                            STATUS_BADGE[app.status] || STATUS_BADGE.applied
                          }`}
                        >
                          {app.status}
                        </span>
                        <select
                          value={app.status}
                          onChange={(e) => handleStatusChange(app._id, e.target.value)}
                          aria-label={`Update status for ${app.fullName}`}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700"
                        >
                          {APP_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 text-xs">
                      <a
                        href={app.resumeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white hover:bg-indigo-700"
                      >
                        Resume <ExternalLink className="h-3 w-3" />
                      </a>
                      {app.linkedinUrl && (
                        <a
                          href={app.linkedinUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          LinkedIn <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      {app.portfolioUrl && (
                        <a
                          href={app.portfolioUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          Portfolio <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>

                    {app.coverNote && (
                      <p className="rounded-lg bg-white p-3 text-xs text-slate-600">
                        {app.coverNote}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Job Posting"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.title}"? All ${deleteTarget.applicantCount || 0} related job applications will also be permanently removed.`
            : ''
        }
        confirmLabel={deleting ? 'Deleting...' : 'Delete Job'}
        danger
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </section>
  )
}

export default AdminCareersPage
