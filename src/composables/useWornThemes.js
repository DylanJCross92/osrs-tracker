import { useAvatarsStore } from '@/stores/avatars'
import { themeByKey, themeVars } from '@/data/profileThemes'

/** The profile themes players wear, for showing beside their pictures. Each takes a player's name; null for someone without one. */
export function useWornThemes() {
  const store = useAvatarsStore()
  store.ensureLoaded()
  const theme = (name) => themeByKey(store.themes[String(name).toLowerCase()])

  /** The theme's accent and ground as CSS variables. */
  function colours(name) {
    const t = theme(name)
    if (!t) return null
    const vars = themeVars(t)
    return { '--tav-ring': vars['--gold'], '--tav-ground': vars['--bg-glow'] }
  }

  return { theme, colours }
}
