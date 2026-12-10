import { track } from '@/utils/analytics'

// Item page analytics that count once per item per visit, so the funnel (landed, used a tool, looked up a player, opened the planner) is a list of
// distinct steps rather than a count of every keystroke. Only the item, its category and the module are sent: nothing about the visitor.
const seen = new Set()
/** Sends `event` once for this item in this page visit. `params` carry the item id and category, never a name the visitor typed. */
export function trackItemOnce(event, itemKey, params = {}) {
  const k = `${itemKey}|${event}`
  if (seen.has(k)) return
  seen.add(k)
  track(event, params)
}
/** Forgets what was counted (a new page visit; and for tests). */
export function resetItemTracking() {
  seen.clear()
}
