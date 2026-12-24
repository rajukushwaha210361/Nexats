import { useEffect, useState } from 'react'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'

const STATUS_BADGE = {
  open: 'bg-amber-50 text-amber-700 ring-amber-200',
  in_progress: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  resolved: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  closed: 'bg-slate-100 text-slate-600 ring-slate-200',
}

function AdminTicketsPage() {
  const [filter, setFilter] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [tickets, setTickets] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [replyText, setReplyText] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  useEffect(() => {
    let cancelled = false
    const params = filter ? { status: filter } : {}
    api
      .get(ENDPOINTS.tickets.all, { params })
      .then(({ data }) => {
        if (!cancelled) {
          setTickets(data.tickets || [])
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.normalizedMessage || 'Failed to load tickets.')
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
  }, [filter, refreshKey])

  const selected = tickets.find((t) => t._id === selectedId) || null

  const handleReply = async (e) => {
    e.preventDefault()
    if (!selected || !replyText.trim()) return
    setBusy(true)
    setError('')
    setFeedback('')
    try {
      await api.post(ENDPOINTS.tickets.reply(selected._id), { message: replyText.trim() })
      setReplyText('')
      setFeedback('Reply sent to student.')
      setRefreshKey((k) => k + 1)
    } catch (err) {
      setError(err.normalizedMessage || 'Failed to send reply.')
    } finally {
      setBusy(false)
    }
  }

  const handleStatus = async (status) => {
    if (!selected) return
    setBusy(true)
    setError('')
    setFeedback('')
    try {
      await api.patch(ENDPOINTS.tickets.status(selected._id), { status })
      setFeedback(`Ticket updated to "${status.replace('_', ' ')}".`)
      setRefreshKey((k) => k + 1)
    } catch (err) {
      setError(err.normalizedMessage || 'Failed to update status.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Support Tickets</h1>
          <p className="mt-1 text-sm text-slate-600">
            Respond to student inquiries, complaints, and billing issues.
          </p>
        </div>

        <select
          value={filter}
          onChange={(e) => {
            setLoading(true)
            setFilter(e.target.value)
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
        >
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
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

      <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          {loading ? (
            <p className="p-6 text-center text-sm text-slate-500">Loading tickets...</p>
          ) : tickets.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500">No support tickets found.</p>
          ) : (
            tickets.map((t) => (
              <button
                key={t._id}
                type="button"
                onClick={() => setSelectedId(t._id)}
                className={`w-full rounded-lg border p-3 text-left transition ${
                  selectedId === t._id
                    ? 'border-indigo-300 bg-indigo-50/70'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-indigo-700">
                    {t.ticketNumber}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ring-1 ring-inset ${
                      STATUS_BADGE[t.status] || STATUS_BADGE.open
                    }`}
                  >
                    {t.status.replace('_', ' ')}
                  </span>
                </div>
                <p className="mt-1 line-clamp-1 text-sm font-semibold text-slate-900">
                  {t.subject}
                </p>
                <p className="text-xs text-slate-500">
                  {t.userId?.name} ({t.userId?.email}) • {t.category}
                </p>
              </button>
            ))
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          {selected ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <span className="font-mono text-xs font-bold text-indigo-700">
                    {selected.ticketNumber}
                  </span>
                  <h2 className="text-lg font-bold text-slate-900">{selected.subject}</h2>
                  <p className="text-xs text-slate-500">
                    {selected.userId?.name} • {selected.userId?.email}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {['in_progress', 'resolved', 'closed'].map((s) => (
                    <button
                      key={s}
                      type="button"
                      disabled={busy || selected.status === s}
                      onClick={() => handleStatus(s)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold capitalize text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                    >
                      {s.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
                {selected.messages?.map((msg) => {
                  const isStaff = msg.senderRole === 'admin' || msg.senderRole === 'employee'
                  return (
                    <div
                      key={msg._id}
                      className={`rounded-lg p-3 text-sm ${
                        isStaff
                          ? 'border border-indigo-200 bg-indigo-50/70'
                          : 'border border-slate-200 bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <strong className="text-slate-900">
                          {msg.senderName} ({msg.senderRole})
                        </strong>
                        <span className="text-slate-400">
                          {new Date(msg.createdAt).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <p className="mt-1.5 whitespace-pre-line text-slate-700">{msg.body}</p>
                    </div>
                  )
                })}
              </div>

              <form onSubmit={handleReply} className="space-y-2 border-t border-slate-100 pt-3">
                <textarea
                  rows={2}
                  required
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write an official admin reply..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {busy ? 'Sending...' : 'Send Reply'}
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div className="flex min-h-[200px] items-center justify-center text-sm text-slate-500">
              Select a ticket to view messages and reply.
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export default AdminTicketsPage
