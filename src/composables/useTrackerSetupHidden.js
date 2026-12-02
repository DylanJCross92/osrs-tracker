import { ref } from 'vue'
import { KEYS, SYNCED_EVENT } from '@/utils/accountData'

// Whether the person has dismissed the tracker's Quick set-up for good. It lives in the planner preferences object, so it is kept in this browser and,
// signed in, in the account (see utils/accountData.js), and follows them to other devices.
const KEY = KEYS.plannerPrefs
const FIELD = 'trackerSetupHidden'

function read() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null')
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  } catch {
    return {}
  }
}
function write(hidden) {
  try {
    const next = { ...read() }
    if (hidden) next[FIELD] = true
    else delete next[FIELD]
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* storage unavailable: it is back next visit */
  }
}

const hidden = ref(read()[FIELD] === true)
if (typeof window !== 'undefined') {
  // A sign-in brings the account's choice.
  window.addEventListener(SYNCED_EVENT, () => {
    hidden.value = read()[FIELD] === true
  })
}

export function useTrackerSetupHidden() {
  function hide() {
    hidden.value = true
    write(true)
  }
  function show() {
    hidden.value = false
    write(false)
  }
  return { hidden, hide, show }
}
