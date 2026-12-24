import { useCallback, useEffect, useState } from 'react'
import api from '../services/api'
import { ENDPOINTS } from '../services/endpoints'
import { SiteContext } from './siteContextInstance'

export function SiteProvider({ children }) {
  const [siteLoading, setSiteLoading] = useState(true)
  const [settings, setSettings] = useState(null)
  const [home, setHome] = useState(null)

  const refreshSite = useCallback(async () => {
    try {
      const { data } = await api.get(ENDPOINTS.site.bootstrap)
      setSettings(data.settings || null)
      setHome(data.home || null)
    } catch {
      // Keep existing state if bootstrap temporarily fails
    } finally {
      setSiteLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    api
      .get(ENDPOINTS.site.bootstrap)
      .then(({ data }) => {
        if (!cancelled) {
          setSettings(data.settings || null)
          setHome(data.home || null)
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setSiteLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <SiteContext.Provider value={{ siteLoading, settings, home, refreshSite }}>
      {children}
    </SiteContext.Provider>
  )
}
