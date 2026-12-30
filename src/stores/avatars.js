import { defineStore } from 'pinia'
import { ref } from 'vue'
import { profilePageApi } from '@/api/profilePage'

// Which players have an uploaded picture (and its version) or wear a theme, for everyone, signed in or not. It is one small request that
// any page showing an avatar can rely on, instead of each page loading the whole player list first.
export const useAvatarsStore = defineStore('avatars', () => {
  const versions = ref({})
  // Who wears a profile theme: { "<lowercase username>": "<theme key>" }.
  const themes = ref({})
  // Who the hiscores have not had for days (most likely a name change): { "<lowercase username>": <days in a row> }.
  const offHiscores = ref({})
  const loaded = ref(false)
  let pending = null

  async function refresh() {
    try {
      const res = await profilePageApi.avatars(loaded.value)
      versions.value = res.avatars || {}
      themes.value = res.themes || {}
      offHiscores.value = res.offHiscores || {}
      loaded.value = true
    } catch {
      // Without it the generated avatars simply stay.
    }
  }

  /** Loads the list once, however many avatars ask at the same time. */
  function ensureLoaded() {
    if (loaded.value) return Promise.resolve()
    if (!pending) pending = refresh().finally(() => (pending = null))
    return pending
  }

  return { versions, themes, offHiscores, loaded, refresh, ensureLoaded }
})
