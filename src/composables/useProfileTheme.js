import { onBeforeUnmount, watch } from 'vue'
import { themeByKey, themeVars } from '@/data/profileThemes'

/**
 * Dresses the whole page in a profile's theme for as long as the calling component is on screen: `key` is a getter for the theme's key
 * (null or unknown means the site's own colours).
 */
export function useProfileTheme(key) {
  let applied = []
  const clear = () => {
    const root = document.documentElement
    applied.forEach((name) => root.style.removeProperty(name))
    applied = []
    delete root.dataset.profileTheme
  }
  watch(
    key,
    (k) => {
      clear()
      const theme = themeByKey(k)
      if (!theme) return
      const root = document.documentElement
      for (const [name, value] of Object.entries(themeVars(theme))) {
        root.style.setProperty(name, value)
        applied.push(name)
      }
      root.dataset.profileTheme = theme.key
    },
    { immediate: true },
  )
  onBeforeUnmount(clear)
}
