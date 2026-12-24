import { useEffect, useState } from 'react'
import { useAuth } from '../../context/useAuth'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'

function WeeklyTasksManager({ programs = [] }) {
  const { isAdmin } = useAuth()
  const [selectedProgramId, setSelectedProgramId] = useState('')
  const [durationWeeks, setDurationWeeks] = useState(4)
  const [weeks, setWeeks] = useState([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  const activeProgramId = selectedProgramId || programs[0]?._id || ''

  useEffect(() => {
    if (!activeProgramId) return undefined
    let cancelled = false
    const url = isAdmin
      ? ENDPOINTS.assignments.weeklyTasks(activeProgramId)
      : ENDPOINTS.employee.weeklyTasks(activeProgramId)

    api
      .get(url)
      .then(({ data }) => {
        if (!cancelled) {
          setDurationWeeks(data.durationWeeks || 4)
          setWeeks(
            (data.weeks || []).map((w) => ({
              ...w,
              todoText: Array.isArray(w.todoItems) ? w.todoItems.join('\n') : '',
            })),
          )
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.normalizedMessage || 'Failed to load weekly tasks.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [activeProgramId, isAdmin])

  const updateWeekField = (weekNumber, field, value) => {
    setWeeks((prev) =>
      prev.map((w) => (w.weekNumber === weekNumber ? { ...w, [field]: value } : w)),
    )
  }

  const handleSave = async (targetWeeks = weeks, label = 'all weeks') => {
    if (!activeProgramId) return
    setSaving(true)
    setError('')
    setFeedback('')
    try {
      const url = isAdmin
        ? ENDPOINTS.assignments.weeklyTasks(activeProgramId)
        : ENDPOINTS.employee.weeklyTasks(activeProgramId)

      const payloadWeeks = targetWeeks.map((w) => ({
        weekNumber: w.weekNumber,
        title: w.title,
        description: w.description,
        todoItems: String(w.todoText || '')
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean),
        timeManagement: w.timeManagement,
        resourceUrl: w.resourceUrl,
        isActive: w.isActive !== false,
      }))

      const { data } = await api.put(url, { weeks: payloadWeeks })
      setWeeks(
        (data.weeks || []).map((w) => ({
          ...w,
          todoText: Array.isArray(w.todoItems) ? w.todoItems.join('\n') : '',
        })),
      )
      setFeedback(`Saved weekly tasks (${label}) successfully!`)
    } catch (err) {
      setError(err.normalizedMessage || 'Failed to save weekly tasks.')
    } finally {
      setSaving(false)
    }
  }

  if (programs.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
        Create an internship program first to configure Week 1 to Week N tasks.
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="space-y-1">
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Select Internship Program
          </label>
          <select
            value={activeProgramId}
            onChange={(e) => {
              setLoading(true)
              setFeedback('')
              setSelectedProgramId(e.target.value)
            }}
            className="min-w-[260px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
          >
            {programs.map((p) => (
              <option key={p._id} value={p._id}>
                {p.title} ({p.durationWeeks || 4} Weeks)
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3">
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            {durationWeeks} Weekly Rows Generated
          </span>
          <button
            type="button"
            disabled={saving || loading}
            onClick={() => handleSave(weeks, 'all weeks')}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save All Weeks'}
          </button>
        </div>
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

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading weekly task rows...
        </div>
      ) : (
        <div className="space-y-4">
          {weeks.map((week) => (
            <div
              key={week.weekNumber}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex rounded-full bg-indigo-600 px-3 py-1 text-xs font-bold text-white">
                    Week {week.weekNumber}
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
                    <input
                      type="checkbox"
                      checked={week.isActive !== false}
                      onChange={(e) => updateWeekField(week.weekNumber, 'isActive', e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600"
                    />
                    <span>Active</span>
                  </label>
                </div>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave([week], `Week ${week.weekNumber}`)}
                  className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
                >
                  Save Week {week.weekNumber}
                </button>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Task Title</label>
                  <input
                    type="text"
                    value={week.title}
                    onChange={(e) => updateWeekField(week.weekNumber, 'title', e.target.value)}
                    placeholder={`e.g., Week ${week.weekNumber}: Build Responsive Landing Page`}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Time Management / Schedule Guide
                  </label>
                  <input
                    type="text"
                    value={week.timeManagement}
                    onChange={(e) =>
                      updateWeekField(week.weekNumber, 'timeManagement', e.target.value)
                    }
                    placeholder="e.g., 8–10 hrs/week • Day 1-3: Build, Day 4: Deploy & LinkedIn post"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Task Description</label>
                  <textarea
                    rows={3}
                    value={week.description}
                    onChange={(e) =>
                      updateWeekField(week.weekNumber, 'description', e.target.value)
                    }
                    placeholder="Explain the objective, deliverable expectations, and LinkedIn proof requirements..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">
                    To-Do List / Deliverables (one step per line)
                  </label>
                  <textarea
                    rows={3}
                    value={week.todoText}
                    onChange={(e) => updateWeekField(week.weekNumber, 'todoText', e.target.value)}
                    placeholder={'Initialize Git repo\nImplement core components\nPost demo video on LinkedIn'}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">
                  Optional Resource / Reference URL
                </label>
                <input
                  type="url"
                  value={week.resourceUrl}
                  onChange={(e) => updateWeekField(week.weekNumber, 'resourceUrl', e.target.value)}
                  placeholder="https://docs.example.com/starter-guide"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default WeeklyTasksManager
