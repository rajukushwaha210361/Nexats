import { useEffect, useState } from 'react'
import { BRAND_SHORT_NAME } from '../../constants/brand'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'

const CATEGORIES = ['general', 'payment', 'certificate', 'technical', 'complaint', 'other']
const PRIORITIES = ['low', 'medium', 'high']

const STATUS_BADGE = {
  open: 'bg-amber-50 text-amber-700 ring-amber-200',
  in_progress: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  resolved: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  closed: 'bg-slate-100 text-slate-600 ring-slate-200',
}

function TicketsTab() {
  const [refreshKey, setRefreshKey] = useState(0)
  const [tickets, setTickets] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  const [subject, setSubject] = useState('')
  const [category, setCategory] = useState('general')
  const [priority, setPriority] = useState('medium')
  const [message, setMessage] = useState('')
  const [creating, setCreating] = useState(false)

  const [replyText, setReplyText] = useState('')
  const [replying, setReplying] = useState(false)

  useEffect(() => {
    let cancelled = false
    api
      .get(ENDPOINTS.tickets.mine)
      .then(({ data }) => {
        if (!cancelled) {
          setTickets(data.tickets || [])
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.normalizedMessage || 'Failed to load support tickets.')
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

  const selectedTicket = tickets.find((t) => t._id === selectedId) || null

  const handleCreate = async (e) => {
    e.preventDefault()
    setError('')
    setFeedback('')
    setCreating(true)
    try {
      const { data } = await api.post(ENDPOINTS.tickets.create, {
        subject: subject.trim(),
        category,
        priority,
        message: message.trim(),
      })
      setSubject('')
      setMessage('')
      setSelectedId(data.ticket._id)
      setFeedback(`Ticket ${data.ticket.ticketNumber} submitted.`)
      setRefreshKey((k) => k + 1)
    } catch (err) {
      setError(err.normalizedMessage || 'Failed to create ticket.')
    } finally {
      setCreating(false)
    }
  }

  const handleReply = async (e) => {
    e.preventDefault()
    if (!selectedTicket || !replyText.trim()) return
    setReplying(true)
    setError('')
    setFeedback('')
    try {
      await api.post(ENDPOINTS.tickets.reply(selectedTicket._id), {
        message: replyText.trim(),
      })
      setReplyText('')
      setFeedback('Reply sent.')
      setRefreshKey((k) => k + 1)
    } catch (err) {
      setError(err.normalizedMessage || 'Failed to send reply.')
    } finally {
      setReplying(false)
    }
  }

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">Support Tickets</h2>
        <p className="text-sm text-slate-600">
          Raise a support ticket or complaint and track replies from the {BRAND_SHORT_NAME} team.
        </p>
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

      <form
        onSubmit={handleCreate}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <h3 className="text-base font-semibold text-slate-900">Create New Ticket / Complaint</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-3">
            <label className="mb-1 block text-xs font-medium text-slate-700">Subject *</label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Payment verification delay for UTR #..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm capitalize outline-none focus:border-indigo-500"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm capitalize outline-none focus:border-indigo-500"
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Message *</label>
          <textarea
            rows={3}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Describe your issue or complaint in detail..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={creating}
            className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {creating ? 'Submitting...' : 'Submit Ticket'}
          </button>
        </div>
      </form>

      <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <h3 className="px-2 pb-2 text-sm font-semibold text-slate-900">
            My Tickets ({tickets.length})
          </h3>
          {loading ? (
            <p className="p-4 text-center text-xs text-slate-500">Loading tickets...</p>
          ) : tickets.length === 0 ? (
            <p className="p-4 text-center text-xs text-slate-500">No support tickets yet.</p>
          ) : (
            <div className="space-y-2">
              {tickets.map((t) => (
                <button
                  key={t._id}
                  type="button"
                  onClick={() => setSelectedId(t._id)}
                  className={`w-full rounded-lg border p-3 text-left transition ${
                    selectedId === t._id
                      ? 'border-indigo-300 bg-indigo-50/70'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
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
                  <p className="mt-0.5 text-xs capitalize text-slate-500">
                    {t.category} • {t.priority} priority • {t.messages?.length || 0} message(s)
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          {selectedTicket ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <span className="font-mono text-xs font-bold text-indigo-700">
                    {selectedTicket.ticketNumber}
                  </span>
                  <h3 className="text-base font-bold text-slate-900">{selectedTicket.subject}</h3>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${
                    STATUS_BADGE[selectedTicket.status] || STATUS_BADGE.open
                  }`}
                >
                  {selectedTicket.status.replace('_', ' ')}
                </span>
              </div>

              <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
                {selectedTicket.messages?.map((msg) => {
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
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <strong className="text-slate-900">
                          {msg.senderName}{' '}
                          {isStaff && (
                            <span className="ml-1 rounded bg-indigo-600 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-white">
                              {msg.senderRole}
                            </span>
                          )}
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

              {selectedTicket.status !== 'closed' && (
                <form onSubmit={handleReply} className="space-y-2 border-t border-slate-100 pt-3">
                  <textarea
                    rows={2}
                    required
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write a follow-up reply..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={replying}
                      className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                    >
                      {replying ? 'Sending...' : 'Send Reply'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            <div className="flex min-h-[200px] items-center justify-center text-sm text-slate-500">
              Select a ticket to view the conversation and replies.
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export default TicketsTab
