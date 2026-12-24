import { useEffect, useState } from 'react'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'

function AdminAuditPage() {
  const [logs, setLogs] = useState([])
  const [search, setSearch] = useState('')
  const [action, setAction] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    const params = {}
    if (search.trim()) params.search = search.trim()
    if (action.trim()) params.action = action.trim()

    api
      .get(ENDPOINTS.admin.auditLogs, { params })
      .then(({ data }) => {
        if (!cancelled) {
          setLogs(data.logs || [])
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.normalizedMessage || 'Failed to load audit logs.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [search, action])

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Audit Logs</h1>
        <p className="mt-1 text-sm text-slate-600">
          Security trail of admin actions, logins, payment verifications, certificates,
          and backups.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search actor, email, action, or IP..."
          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm outline-none focus:border-indigo-500 sm:w-72"
        />
        <select
          value={action}
          onChange={(e) => setAction(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Actions</option>
          <option value="auth.login_success">Login Success</option>
          <option value="auth.login_failed">Login Failed</option>
          <option value="payment.verified">Payment Verified</option>
          <option value="payment.rejected">Payment Rejected</option>
          <option value="certificate.issued">Certificate Issued</option>
          <option value="certificate.revoked">Certificate Revoked</option>
          <option value="settings.updated">Settings Updated</option>
          <option value="backup.exported">Backup Exported</option>
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading audit logs...</div>
        ) : logs.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No audit entries found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">IP Address</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log._id}>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                      {new Date(log.createdAt).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{log.actorName}</p>
                      <p className="text-slate-500">
                        {log.actorEmail || '—'} ({log.actorRole})
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-800">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {log.targetEntity}
                      {log.targetId ? ` #${String(log.targetId).slice(-6)}` : ''}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-500">{log.ip || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}

export default AdminAuditPage
