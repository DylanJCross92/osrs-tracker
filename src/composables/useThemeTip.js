import { ref } from 'vue'
import { NOTICE } from '@/composables/useFeatureNotice'

// The small "new" tip beside a profile's Theme button. It is shown once in a browser: it counts as seen the moment it appears, stays until
// closed, used or left behind, and stops being offered when themes are no longer news (the note's end date).
const KEY = 'tickgains:theme-tip-seen'
// Only for a browser that cannot save: seen then lasts until the page is reloaded.
let unsaved = false
const showing = ref(false)

function seen() {
  try {
    return unsaved || !!localStorage.getItem(KEY)
  } catch {
    return unsaved
  }
}
function remember() {
  try {
    localStorage.setItem(KEY, '1')
  } catch {
    unsaved = true
  }
}

export function useThemeTip() {
  function offer() {
    if (seen() || Date.now() >= NOTICE.until) return
    remember()
    showing.value = true
  }
  /** Takes it off the screen without a word on whether it was ever shown. */
  function hide() {
    showing.value = false
  }
  /** They know about themes now: it never needs to appear. */
  function found() {
    hide()
    remember()
  }
  return { showing, offer, hide, found }
}
