import { useContext } from 'react'
import { SiteContext } from './siteContextInstance'

export function useSite() {
  return useContext(SiteContext) || { siteLoading: false, settings: null, home: null, refreshSite: async () => {} }
}
