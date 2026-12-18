import { ref } from 'vue'
import { KEYS, SYNCED_EVENT } from '@/utils/accountData'
import { itemGoalById } from '@/data/itemGoals'
import { goalsApi } from '@/api/goals'
import { useAuth } from '@/composables/useAuth'
import { track } from '@/utils/analytics'

// The items someone is going after (the item goals page). They live in this browser, so it works signed out, and, because the key is one the
// account keeps in step (utils/accountData.js), follow a signed-in person to their other devices. A goal is
//   { id, addedAt, gotAt, startKc, kills, pace, hidden }
// id: a key from data/itemGoals.js. gotAt: when they marked it obtained (null until then). startKc: the boss's kill count when the goal was set, so the
// page can say how many kills have gone into it since. kills: a count typed in, for a monster the hiscores do not count. pace: kills a week, when typed in on the goal's page.
// Signed in with a profile, the list shows on it (the one picked as "you"), the same as plans do; `hidden` is set on a goal hidden from its card.
export const MAX_ITEM_GOALS = 60
const KEY = KEYS.itemGoals

function clean(list) {
  if (!Array.isArray(list)) return []
  const seen = new Set()
  const out = []
  for (const g of list) {
    if (!g || typeof g.id !== 'string' || seen.has(g.id) || !itemGoalById(g.id)) continue
    seen.add(g.id)
    out.push({ id: g.id, addedAt: g.addedAt || null, gotAt: g.gotAt || null, startKc: Number.isFinite(g.startKc) ? g.startKc : null, kills: Number.isFinite(g.kills) ? g.kills : null, ...(g.pace > 0 ? { pace: Math.floor(g.pace) } : {}), ...(g.hidden ? { hidden: true } : {}) })
  }
  return out.slice(0, MAX_ITEM_GOALS)
}

function read() {
  try {
    return clean(JSON.parse(localStorage.getItem(KEY) || '[]'))
  } catch {
    return []
  }
}

// Module level, so every place that shows the list shares one copy.
const goals = ref(read())
const reload = () => {
  goals.value = read()
}
if (typeof window !== 'undefined') {
  window.addEventListener(SYNCED_EVENT, reload)
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) reload()
  })
}

// The profile the list shows on: none when signed out or without a claimed profile.
function myProfile() {
  const { loggedIn, selectedProfile } = useAuth()
  return loggedIn.value ? selectedProfile.value?.username || '' : ''
}
let shareTimer = 0
/** Sends the list to your profile now (nothing to do without one). Rejects when the server does not take it. */
export function shareItemGoals() {
  clearTimeout(shareTimer)
  const name = myProfile()
  return name ? goalsApi.setItemGoals(name, { show: true, goals: goals.value }) : Promise.resolve(null)
}
// A moment after a change made here, on whichever page. (A list that only changed because of account sync or signing out is not sent.)
function shareSoon() {
  clearTimeout(shareTimer)
  if (myProfile()) shareTimer = setTimeout(() => shareItemGoals().catch(() => {}), 800)
}

function save(next) {
  goals.value = next
  shareSoon()
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* kept for this visit only */
  }
}

/** Test helper: reads the list from storage again. */
export const reloadItemGoals = reload

export function useItemGoals() {
  const has = (id) => goals.value.some((g) => g.id === id)
  /** Sets an item as a goal. `startKc` is the kill count now, when it is known. False when it is already one, unknown, or the list is full. */
  function add(id, startKc = null, source = 'page') {
    if (!itemGoalById(id) || has(id) || goals.value.length >= MAX_ITEM_GOALS) return false
    save([...goals.value, { id, addedAt: new Date().toISOString(), gotAt: null, startKc: Number.isFinite(startKc) ? startKc : null, kills: null }])
    track('item_goal_add', { source, item: id })
    return true
  }
  function remove(id) {
    if (!has(id)) return
    save(goals.value.filter((g) => g.id !== id))
    track('item_goal_remove', { item: id })
  }
  const patch = (id, change) => save(goals.value.map((g) => (g.id === id ? { ...g, ...change } : g)))
  /** Marks an item as obtained, or takes that back. */
  function setGot(id, got) {
    patch(id, { gotAt: got ? new Date().toISOString() : null })
    if (got) track('item_goal_got', { item: id })
  }
  /** The kills typed in for a monster the hiscores do not count. Empty clears it. */
  function setKills(id, value) {
    const n = Number(value)
    patch(id, { kills: value === '' || value == null || !Number.isFinite(n) || n < 0 ? null : Math.min(Math.floor(n), 10_000_000) })
  }
  /** Kills a week, typed in. Empty goes back to what the kill history says. */
  function setPace(id, value) {
    const n = Math.floor(Number(value))
    patch(id, { pace: n > 0 ? Math.min(n, 100_000) : undefined })
  }
  /** Keeps a goal off your profile, or puts it back. */
  function setHidden(id, hidden) {
    patch(id, { hidden: hidden || undefined })
    track(hidden ? 'item_goal_hide' : 'item_goal_show', { item: id })
  }
  return { goals, has, add, remove, setGot, setKills, setPace, setHidden }
}
