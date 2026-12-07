import { computed, ref } from 'vue'
import { KEYS, SYNCED_EVENT } from '@/utils/accountData'

// The quest the person is working towards, and the levels they have ticked off by hand on the way. It lives in the planner preferences object, so it
// is kept in this browser and, signed in, in the account (see utils/accountData.js), and follows them to other devices.
const KEY = KEYS.plannerPrefs
const FIELD = 'questPath'

function read() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null')
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  } catch {
    return {}
  }
}
function clean(v) {
  if (!v || typeof v.target !== 'string' || !v.target) return { target: '', ticks: [] }
  return { target: v.target, ticks: Array.isArray(v.ticks) ? v.ticks.filter((t) => typeof t === 'string') : [] }
}
function write(v) {
  try {
    const next = { ...read() }
    if (v.target) next[FIELD] = v
    else delete next[FIELD]
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* storage unavailable: it is back next visit */
  }
}

const state = ref(clean(read()[FIELD]))
if (typeof window !== 'undefined') {
  // A sign-in brings the account's choice.
  window.addEventListener(SYNCED_EVENT, () => {
    state.value = clean(read()[FIELD])
  })
}

export function useQuestPath() {
  const target = computed(() => state.value.target)
  const ticked = computed(() => new Set(state.value.ticks))
  const save = (v) => {
    state.value = v
    write(v)
  }
  return {
    target,
    ticked,
    /** Work towards a quest. A new one starts with no hand ticks. */
    setTarget: (slug) => save({ target: slug, ticks: slug === state.value.target ? state.value.ticks : [] }),
    clear: () => save({ target: '', ticks: [] }),
    /** Tick a level ("Skill:level") on or off by hand, for when no player's levels are loaded. */
    tick: (key, on) => {
      const ticks = new Set(state.value.ticks)
      if (on) ticks.add(key)
      else ticks.delete(key)
      save({ target: state.value.target, ticks: [...ticks] })
    },
  }
}
