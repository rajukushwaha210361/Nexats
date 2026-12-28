import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'
import { formatINR } from '../../utils/formatCurrency'
import WeeklyTasksManager from '../assignments/WeeklyTasksManager'
import CategoryManager from '../catalog/CategoryManager'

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
      todoText: found?.todoText ?? '',
      timeManagement: found?.timeManagement || '',
    }
  })
}

function EmployeeInternshipsPage() {
  const [tab, setTab] = useState('internships')
  const [internships, setInternships] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)
  const [form, setForm] = useState({
    title: '',
    categoryName: '',
    domain: '',
    durationWeeks: '4',
    duration: '4 Weeks',
    isFree: false,
    fee: '299',
    isActive: true,
  })
  const [weekBoxes, setWeekBoxes] = useState(() => buildWeekBoxes(4))
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    Promise.all([
      api.get(ENDPOINTS.employee.internships),
      api.get(ENDPOINTS.employee.categories),
    ])
      .then(([intRes, catRes]) => {
        if (!cancelled) {
          setInternships(intRes.data.internships || [])
          setCategories(catRes.data.categories || [])
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.normalizedMessage || 'Failed to load internships.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [refreshKey])

  const handleCreate = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    setFeedback('')
    try {
      const weeksCount = Math.min(52, Math.max(1, Number(form.durationWeeks) || 4))
      const { data } = await api.post(ENDPOINTS.employee.internships, {
        title: form.title.trim(),
        categoryName: form.categoryName.trim(),
        domain: form.domain.trim() || form.categoryName.trim() || 'Technology',
        durationWeeks: weeksCount,
        duration: form.duration.trim() || `${weeksCount} Weeks`,
        isFree: Boolean(form.isFree),
        fee: form.isFree ? 0 : Number(form.fee) || 0,
        syllabus: weekBoxes.map((w) => w.title.trim()).filter(Boolean),
        isActive: form.isActive,
      })

      if (data.internship?._id) {
        await api.put(ENDPOINTS.employee.weeklyTasks(data.internship._id), {
          weeks: weekBoxes.map((w) => ({
            weekNumber: w.weekNumber,
            title: w.title.trim(),
            description: w.description.trim(),
            todoItems: String(w.todoText || '')
              .split(/\r?\n/)
              .map((line) => line.trim())
              .filter(Boolean),
            timeManagement: w.timeManagement.trim(),
            isActive: true,
          })),
        })
      }

      toast.success('Internship & weekly tasks created.')
      setFeedback('Internship & weekly tasks created.')
      setForm({
        title: '',
        categoryName: '',
        domain: '',
        durationWeeks: '4',
        duration: '4 Weeks',
        isFree: false,
        fee: '299',
        isActive: true,
      })
      setWeekBoxes(buildWeekBoxes(4))
      setRefreshKey((k) => k + 1)
    } catch (err) {
      const msg = err.normalizedMessage || 'Failed to create internship.'
      setError(msg)
      toast.error(msg)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Internships, Categories &amp; Weekly Tasks
        </h1>
        <p className="text-sm text-slate-600">
          Manage internship categories, duration weeks, and Week 1 to Week N task checklists.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200">
        {[
          { id: 'internships', label: `Internships (${internships.length})` },
          { id: 'categories', label: `Manage Categories (${categories.length})` },
          { id: 'weekly-tasks', label: 'Weekly Tasks' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
              tab === t.id
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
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

      {tab === 'categories' && (
        <CategoryManager onChanged={() => setRefreshKey((k) => k + 1)} />
      )}

      {tab === 'weekly-tasks' && <WeeklyTasksManager programs={internships} />}

      {tab === 'internships' && (
        <div className="space-y-6">
          <form onSubmit={handleCreate} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-base font-bold text-slate-900">Create Internship Program</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Internship Title"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm lg:col-span-2"
              />
              <div>
                <input
                  type="text"
                  required
                  list="employee-internship-categories"
                  value={form.categoryName}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      categoryName: e.target.value,
                      domain: e.target.value,
                    }))
                  }
                  placeholder="Category (type or pick)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <datalist id="employee-internship-categories">
                  {categories.map((c) => (
                    <option key={c._id} value={c.name} />
                  ))}
                </datalist>
              </div>
              <input
                type="number"
                min="1"
                max="52"
                required
                value={form.durationWeeks}
                onChange={(e) => {
                  const val = e.target.value
                  setForm((p) => ({
                    ...p,
                    durationWeeks: val,
                    duration: `${val || 4} Weeks`,
                  }))
                  if (Number(val) >= 1 && Number(val) <= 52) {
                    setWeekBoxes((prev) => buildWeekBoxes(val, prev))
                  }
                }}
                placeholder="Weeks"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={form.isFree ? '0' : '1'}
                  required
                  disabled={Boolean(form.isFree)}
                  value={form.isFree ? '0' : form.fee}
                  onChange={(e) => setForm((p) => ({ ...p, fee: e.target.value }))}
                  placeholder={form.isFree ? '0 (FREE)' : 'Fee (₹)'}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-500"
                />
                <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 text-xs font-semibold text-emerald-700">
                  <input
                    type="checkbox"
                    checked={Boolean(form.isFree)}
                    onChange={(e) => {
                      const checked = e.target.checked
                      setForm((p) => ({
                        ...p,
                        isFree: checked,
                        fee: checked ? '0' : p.fee === '0' ? '299' : p.fee,
                      }))
                    }}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  Free
                </label>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Week-Wise Syllabus &amp; Tasks ({weekBoxes.length} Weeks)
              </p>
              <div className="grid gap-3 md:grid-cols-2">
                {weekBoxes.map((box) => (
                  <div
                    key={box.weekNumber}
                    className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                  >
                    <span className="inline-flex rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white">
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
                      placeholder={`Week ${box.weekNumber} Task Title`}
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
                      placeholder="Description / deliverables..."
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
                      placeholder="Time management notes"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {saving ? 'Creating...' : 'Create Internship'}
            </button>
          </form>

          {loading ? (
            <div className="p-6 text-center text-sm text-slate-500">Loading...</div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Title</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Duration</th>
                    <th className="px-4 py-3">Fee</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {internships.map((item) => (
                    <tr key={item._id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-slate-900">{item.title}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {item.categoryId?.name || item.domain}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {item.durationWeeks || 4} Weeks
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {formatINR(item.fee)}
                      </td>
                      <td className="px-4 py-3">{item.isActive ? 'Active' : 'Hidden'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

export default EmployeeInternshipsPage
