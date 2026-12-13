// What the goal at the top of a profile says: what is being worked on, where the player is with it, and when it should be reached.
import { planStatus } from '@/utils/dashboard'
import { formatXp } from '@/utils/osrsSkills'
import { levelAtXp, xpAtLevel } from '@/utils/xpLevels'

const DAY = 86_400_000
// The pace is read over the last month, and only when a finish date within two years comes out of it.
const PACE_DAYS = 30
const FURTHEST_DAYS = 730

const clamp = (n) => Math.min(100, Math.max(0, Math.round(n)))

function finishDate(days, now) {
  const date = new Date(now + days * DAY)
  const sameYear = date.getFullYear() === new Date(now).getFullYear()
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) })
}

/** Days left going by the XP gained in this skill lately; null when there is too little to go on. */
function paceDays(history, skill, currentXp, remaining, now) {
  const from = (history || []).find((s) => now - new Date(s.capturedAt).getTime() <= PACE_DAYS * DAY && s.skills?.[skill])
  if (!from) return null
  const span = (now - new Date(from.capturedAt).getTime()) / DAY
  const gained = currentXp - from.skills[skill].xp
  if (span < 1 || !(gained > 0)) return null
  const days = Math.ceil(remaining / (gained / span))
  return days <= FURTHEST_DAYS ? days : null
}

/** One skill goal: the level it started at, the level now and the level it is for, how far along the bar is, and the date it should be reached (from the plan's hours, else from the recent pace). */
function skillGoal({ skill, startXp, currentXp, targetXp, hours = null, perDay = 2 }, { history, now }) {
  const targetLevel = levelAtXp(targetXp, true)
  // A target that is not a level on the nose (13M XP, say) is told in XP.
  const inLevels = xpAtLevel(targetLevel) === targetXp
  const days = hours > 0 ? Math.ceil(hours / perDay) : paceDays(history, skill, currentXp, Math.max(0, targetXp - currentXp), now)
  return {
    skill,
    title: inLevels ? `${skill} ${targetLevel}` : `${formatXp(targetXp)} ${skill} XP`,
    pct: targetXp > startXp ? clamp(((currentXp - startXp) / (targetXp - startXp)) * 100) : 100,
    start: inLevels ? String(levelAtXp(startXp, true)) : formatXp(startXp),
    current: inLevels ? `Level ${levelAtXp(currentXp, true)}` : formatXp(currentXp),
    target: inLevels ? String(targetLevel) : formatXp(targetXp),
    date: days ? finishDate(days, now) : '',
    // What the road to it is worked out from (see utils/goalPath.js).
    path: currentXp < targetXp ? { skill, startXp, currentXp, targetXp } : null,
  }
}

const finished = (title, count) => ({ skill: '', title, pct: 100, start: '', current: 'Every goal reached', target: '', date: '', count, done: count })

/**
 * plan: the profile's header plan ({ planId, name, percent, reached, count, updatedAt }) or null; shown: every plan shown on the profile (with its
 * snapshot when the viewer may open it); goals: the goals tracked one by one; latest and history: the player's snapshots.
 * Returns null when there is no goal, else { skill, title, pct, start, current, target, date, done, count }; start, target and date are '' when they can't be told.
 */
export function headerGoalView({ plan = null, shown = [], goals = [], latest = null, history = [] } = {}, now = Date.now()) {
  const at = { history, now }
  if (!plan) {
    const g = goals.find((x) => x.pinned && !x.fromPlan)
    if (!g) return null
    if (g.reached) return { ...finished(g.title, 0), current: 'Goal reached' }
    return { ...skillGoal(g, at), count: 0, done: 0 }
  }

  const entry = shown.find((p) => p.planId === plan.planId)
  const saved = entry?.snapshot?.plan
  if (saved?.goals?.length && latest?.skills) {
    let status = null
    try {
      status = planStatus({ ...saved, statsAt: saved.statsAt || entry.updatedAt }, { latest, history }, new Date(now))
    } catch {
      status = null
    }
    if (status?.tracked) {
      const { per, completedGoals: done, goalCount: count } = status.progress
      const i = per.findIndex((p) => !p.done)
      if (i < 0) return finished(plan.name, count)
      const p = per[i]
      const targetXp = saved.goals[i].targetXp
      const startXp = targetXp - p.total
      const view = skillGoal({ skill: p.skill, startXp, currentXp: startXp + p.gained, targetXp, hours: p.hoursLeft, perDay: Number(saved.hoursPerDay) || 2 }, at)
      // The plan's own choices for this skill, and the skills it goes on to.
      const next = per.flatMap((n, j) => {
        if (j <= i || n.done) return []
        const to = saved.goals[j].targetXp
        return [{ skill: n.skill, from: levelAtXp(to - n.total + n.gained, true), to: levelAtXp(to, true), hours: n.hoursLeft }]
      })
      if (view.path) view.path = { ...view.path, startXp, saved: saved.goals[i], plan: saved, planId: plan.planId, shared: Boolean(entry.showFull), next }
      return { ...view, count, done }
    }
  }

  // Without the whole plan (not shared), the plan whose goals the profile tracks still says which skill is next.
  const tracked = !entry || entry.isGoal ? goals.filter((g) => g.fromPlan) : []
  if (tracked.length) {
    const done = tracked.filter((g) => g.reached).length
    const next = tracked.find((g) => !g.reached)
    if (!next) return finished(plan.name, tracked.length)
    return { ...skillGoal(next, at), count: tracked.length, done }
  }

  return { skill: '', title: plan.name, pct: clamp(plan.percent), start: '', current: `${plan.percent}% there`, target: '', date: '', done: plan.reached || 0, count: plan.count || 0 }
}
