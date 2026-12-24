import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'

const triggerJsonDownload = (blob, filename) => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function AdminHealthPage() {
  const [health, setHealth] = useState(null)
  const [loading, setLoading] = useState(true)
  const [downloading, setDownloading] = useState(false)

  useEffect(() => {
    let cancelled = false
    api
      .get(ENDPOINTS.admin.health)
      .then(({ data }) => {
        if (!cancelled) setHealth(data.health)
      })
      .catch((err) => {
        if (!cancelled) toast.error(err.normalizedMessage || 'Failed to load system health.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const handleBackupDownload = async () => {
    setDownloading(true)
    try {
      const response = await api.get(ENDPOINTS.admin.exportBackup, { responseType: 'blob' })
      triggerJsonDownload(
        response.data,
        `nexats-backup-${new Date().toISOString().slice(0, 10)}.json`,
      )
      toast.success('Database backup downloaded.')
    } catch (err) {
      toast.error(err.normalizedMessage || 'Failed to export backup.')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            System Health &amp; Backups
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Monitor database connectivity, runtime metrics, and export full MongoDB JSON backups.
          </p>
        </div>

        <button
          type="button"
          disabled={downloading}
          onClick={handleBackupDownload}
          className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {downloading ? 'Exporting Backup...' : 'Download MongoDB JSON Backup'}
        </button>
      </div>

      {loading || !health ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Checking system health...
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">API Status</p>
              <p className="mt-1 text-xl font-bold capitalize text-emerald-700">{health.status}</p>
              <p className="mt-1 text-xs text-slate-400">
                Node {health.nodeVersion} ({health.environment})
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">MongoDB</p>
              <p className="mt-1 text-xl font-bold capitalize text-slate-900">
                {health.database?.state}
              </p>
              <p className="mt-1 truncate text-xs text-slate-400">DB: {health.database?.name}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Memory (RSS / Heap)</p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {health.memoryMb?.rss} / {health.memoryMb?.heapUsed} MB
              </p>
              <p className="mt-1 text-xs text-slate-400">Uptime: {health.uptimeSeconds}s</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Integrations</p>
              <p className="mt-1 text-xs font-semibold text-slate-700">
                SMTP: {health.integrations?.smtpConfigured ? 'Configured' : 'Not set'}
              </p>
              <p className="text-xs font-semibold text-slate-700">
                Razorpay: {health.integrations?.razorpayConfigured ? 'Configured' : 'Sandbox'}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-bold text-slate-900">Collection Document Counts</h2>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {Object.entries(health.collections || {}).map(([name, count]) => (
                <div key={name} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                  <p className="text-xs font-medium capitalize text-slate-500">{name}</p>
                  <p className="mt-0.5 text-lg font-extrabold text-slate-900">{count}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

export default AdminHealthPage
