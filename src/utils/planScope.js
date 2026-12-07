// Which saved plans a list shows. Plans belong to the player they were made for (plan.player.rsn); a plan made for no player belongs to nobody and
// is listed whichever player is chosen. The choice is '' (the player the page is about, the default), ALL, or the name of another player.
import { normName } from '@/utils/sameName'

export const ALL = '*'

/** The players that have plans, as [{ key, name, count }]: the viewer first (even with none, once others have some), then the rest by how many plans they have. */
export function planPlayers(plans = [], viewer = '') {
  const seen = new Map()
  for (const p of plans) {
    const name = p.player?.rsn
    const key = normName(name)
    if (!key) continue
    const have = seen.get(key)
    if (have) have.count++
    else seen.set(key, { key, name, count: 1 })
  }
  const list = [...seen.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
  const me = normName(viewer)
  if (me && !seen.has(me) && list.length) list.unshift({ key: me, name: viewer, count: 0 })
  else if (me) list.sort((a, b) => (b.key === me) - (a.key === me))
  return list
}

/** The plans to list for a choice. */
export function plansFor(plans = [], choice = '', viewer = '') {
  if (choice === ALL) return plans
  const key = normName(choice || viewer)
  if (!key) return plans
  return plans.filter((p) => !p.player?.rsn || normName(p.player.rsn) === key)
}

/** Whether the dropdown is worth showing: plans for more than one player. */
export const needsPicker = (players) => players.length > 1
