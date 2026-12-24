import { RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import api from '../services/api'
import { ENDPOINTS } from '../services/endpoints'

function CaptchaBox({ value, onChange, onTokenChange, refreshTrigger = 0 }) {
  const [svgDataUrl, setSvgDataUrl] = useState('')
  const [loading, setLoading] = useState(true)

  const loadChallenge = useCallback(() => {
    setLoading(true)
    api
      .get(ENDPOINTS.auth.captcha)
      .then(({ data }) => {
        setSvgDataUrl(data.svgDataUrl || '')
        onTokenChange(data.captchaToken || '')
        onChange('')
      })
      .catch(() => {
        setSvgDataUrl('')
        onTokenChange('')
      })
      .finally(() => setLoading(false))
  }, [onChange, onTokenChange])

  useEffect(() => {
    let cancelled = false
    api
      .get(ENDPOINTS.auth.captcha)
      .then(({ data }) => {
        if (!cancelled) {
          setSvgDataUrl(data.svgDataUrl || '')
          onTokenChange(data.captchaToken || '')
          onChange('')
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSvgDataUrl('')
          onTokenChange('')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [refreshTrigger, onChange, onTokenChange])

  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-700">Security Check (CAPTCHA)</span>
        <button
          type="button"
          onClick={loadChallenge}
          aria-label="Refresh CAPTCHA"
          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex h-12 w-40 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white">
          {loading ? (
            <span className="text-xs text-slate-400">Loading...</span>
          ) : svgDataUrl ? (
            <img src={svgDataUrl} alt="CAPTCHA challenge" className="h-full w-full object-contain" />
          ) : (
            <span className="text-xs text-red-500">Unavailable</span>
          )}
        </div>
        <input
          type="text"
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Enter answer"
          aria-label="CAPTCHA answer"
          className="min-w-[120px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        />
      </div>
    </div>
  )
}

export default CaptchaBox
