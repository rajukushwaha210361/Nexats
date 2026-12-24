import { useState } from 'react'
import { useAuth } from '../../context/useAuth'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'

function ProfileTab() {
  const { user, refreshUser } = useAuth()

  const [form, setForm] = useState({
    name: user?.name || '',
    profilePicture: user?.profilePicture || '',
    college: user?.academic?.college || '',
    university: user?.academic?.university || '',
    degree: user?.academic?.degree || '',
    branch: user?.academic?.branch || '',
    currentYear: user?.academic?.currentYear || '',
    graduationYear: user?.academic?.graduationYear || '',
    address: user?.address || '',
    githubUrl: user?.socials?.githubUrl || '',
    linkedinUrl: user?.socials?.linkedinUrl || '',
    portfolioUrl: user?.socials?.portfolioUrl || '',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setFeedback('')
    setSaving(true)

    try {
      await api.put(ENDPOINTS.users.profile, {
        name: form.name.trim(),
        profilePicture: form.profilePicture.trim(),
        address: form.address.trim(),
        academic: {
          college: form.college.trim(),
          university: form.university.trim(),
          degree: form.degree.trim(),
          branch: form.branch.trim(),
          currentYear: form.currentYear.trim(),
          graduationYear: form.graduationYear.trim(),
        },
        socials: {
          githubUrl: form.githubUrl.trim(),
          linkedinUrl: form.linkedinUrl.trim(),
          portfolioUrl: form.portfolioUrl.trim(),
        },
      })
      await refreshUser()
      setFeedback('Profile saved successfully.')
    } catch (err) {
      setError(err.normalizedMessage || 'Failed to save profile.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
    >
      <div className="flex flex-wrap items-center gap-4 border-b border-slate-100 pb-5">
        {form.profilePicture ? (
          <img
            src={form.profilePicture}
            alt={form.name || 'Profile'}
            className="h-16 w-16 rounded-full border border-slate-200 object-cover"
          />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-indigo-100 text-xl font-bold text-indigo-700">
            {(user?.name || 'U').charAt(0).toUpperCase()}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold text-slate-900">Extended Profile</h2>
          <p className="text-sm text-slate-500">
            Keep your academic and portfolio details updated for mentors and documents.
          </p>
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Full Name</label>
          <input
            type="text"
            required
            value={form.name}
            onChange={(e) => setField('name', e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Profile Picture URL
          </label>
          <input
            type="url"
            value={form.profilePicture}
            onChange={(e) => setField('profilePicture', e.target.value)}
            placeholder="https://example.com/photo.jpg"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Verified Email (change in Account Settings)
          </label>
          <input
            type="email"
            disabled
            value={user?.email || ''}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Verified Mobile (change in Account Settings)
          </label>
          <input
            type="text"
            disabled
            value={user?.phone || 'Not set'}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
          />
        </div>
      </div>

      <div className="space-y-4 border-t border-slate-100 pt-5">
        <h3 className="text-sm font-semibold text-slate-900">Academic Details</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">College</label>
            <input
              type="text"
              value={form.college}
              onChange={(e) => setField('college', e.target.value)}
              placeholder="e.g., ABC Institute of Technology"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">University</label>
            <input
              type="text"
              value={form.university}
              onChange={(e) => setField('university', e.target.value)}
              placeholder="e.g., State Technical University"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Degree</label>
            <input
              type="text"
              value={form.degree}
              onChange={(e) => setField('degree', e.target.value)}
              placeholder="e.g., B.Tech, BCA, MCA"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Branch</label>
            <input
              type="text"
              value={form.branch}
              onChange={(e) => setField('branch', e.target.value)}
              placeholder="e.g., Computer Science"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Current Year</label>
            <input
              type="text"
              value={form.currentYear}
              onChange={(e) => setField('currentYear', e.target.value)}
              placeholder="e.g., 3rd Year"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Graduation Year
            </label>
            <input
              type="text"
              value={form.graduationYear}
              onChange={(e) => setField('graduationYear', e.target.value)}
              placeholder="e.g., 2027"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Address</label>
          <textarea
            rows={2}
            value={form.address}
            onChange={(e) => setField('address', e.target.value)}
            placeholder="Street, City, State, PIN Code"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      <div className="space-y-4 border-t border-slate-100 pt-5">
        <h3 className="text-sm font-semibold text-slate-900">Social &amp; Portfolio Links</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">GitHub URL</label>
            <input
              type="url"
              value={form.githubUrl}
              onChange={(e) => setField('githubUrl', e.target.value)}
              placeholder="https://github.com/username"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">LinkedIn URL</label>
            <input
              type="url"
              value={form.linkedinUrl}
              onChange={(e) => setField('linkedinUrl', e.target.value)}
              placeholder="https://linkedin.com/in/username"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Portfolio URL</label>
            <input
              type="url"
              value={form.portfolioUrl}
              onChange={(e) => setField('portfolioUrl', e.target.value)}
              placeholder="https://yourportfolio.com"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end border-t border-slate-100 pt-4">
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </div>
    </form>
  )
}

export default ProfileTab
