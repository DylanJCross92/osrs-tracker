import { computed, ref } from 'vue'
import { KEYS, SYNCED_EVENT } from '@/utils/accountData'

// The quests the person is working towards (up to MAX_GOALS), each with the levels they have ticked off by hand on the way. They live in the planner
// preferences object in this browser (see utils/accountData.js). The first version kept one quest under `questPath`; it is read as the first goal.
const KEY = KEYS.plannerPrefs
const FIELD = 'questGoals'
const LEGACY = 'questPath'
export const MAX_GOALS = 8

function read() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null')
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  } catch {
    return {}
  }
}
function cleanGoal(v) {
  if (!v || typeof v.target !== 'string' || !v.target) return null
  return { target: v.target, ticks: Array.isArray(v.ticks) ? v.ticks.filter((t) => typeof t === 'string') : [] }
}
function load() {
  const prefs = read()
  const list = Array.isArray(prefs[FIELD]) ? prefs[FIELD] : prefs[LEGACY] ? [prefs[LEGACY]] : []
  const seen = new Set()
  const out = []
  for (const g of list.map(cleanGoal)) {
    if (g && !seen.has(g.target)) {
      seen.add(g.target)
      out.push(g)
    }
  }
  return out.slice(0, MAX_GOALS)
}
function write(goals) {
  try {
    const next = { ...read() }
    delete next[LEGACY]
    if (goals.length) next[FIELD] = goals
    else delete next[FIELD]
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* storage unavailable: it is back next visit */
  }
}

const state = ref(load())
if (typeof window !== 'undefined') {
  // A sign-in brings the account's choice.
  window.addEventListener(SYNCED_EVENT, () => {
    state.value = load()
  })
}

export function useQuestPath() {
  const goals = computed(() => state.value)
  const save = (list) => {
    state.value = list
    write(list)
  }
  const has = (slug) => state.value.some((g) => g.target === slug)
  return {
    /** Every quest being worked towards, in the order added: [{ target, ticks }]. */
    goals,
    has,
    full: computed(() => state.value.length >= MAX_GOALS),
    /** Work towards a quest too. False when it already is one, or there is no room. */
    add(slug) {
      if (!slug || has(slug) || state.value.length >= MAX_GOALS) return false
      save([...state.value, { target: slug, ticks: [] }])
      return true
    },
    remove: (slug) => save(state.value.filter((g) => g.target !== slug)),
    /** The levels ticked off by hand for one quest ("Skill:level"), for when no player's levels are loaded. */
    tickedFor: (slug) => new Set(state.value.find((g) => g.target === slug)?.ticks || []),
    /** Tick a level on or off by hand. */
    tick(slug, key, on) {
      save(
        state.value.map((g) => {
          if (g.target !== slug) return g
          const ticks = new Set(g.ticks)
          if (on) ticks.add(key)
          else ticks.delete(key)
          return { target: slug, ticks: [...ticks] }
        }),
      )
    },
  }
}
