import { createContext, useContext, useEffect, useState } from 'react'
import { api } from './api'

const SiteContext = createContext({ settings: null, refresh: () => {} })

export function SiteProvider({ children }) {
  const [settings, setSettings] = useState(null)
  const refresh = () => api('settings').then(setSettings).catch(() => setSettings({}))
  useEffect(() => { refresh() }, [])
  return <SiteContext.Provider value={{ settings, refresh }}>{children}</SiteContext.Provider>
}

export function useSite() {
  const { settings, refresh } = useContext(SiteContext)
  const s = settings || {}
  return {
    loaded: !!settings,
    refresh,
    site: s.site || {},
    hero: s.hero || {},
    stats: s.stats || [],
    about: s.about || {},
    involve: s.involve || {},
    campaign: s.campaign || {},
    support: s.support || {},
    policies: s.policies || {},
  }
}
