// How a plan shown on a profile stands, for its card and for its page, worked out the way the planner and the dashboard do (utils/dashboard.js planStatus), so the
// card, the opened plan and the planner all say the same thing. Without the whole plan (the owner has not shared it) it falls back to the simple progress the
// server worked out from the plan's goals.
import { completedAt, planBadge, planPctText, planStatus } from '@/utils/dashboard'

/**
 * plan: an item of the profile's shown plans ({ snapshot, updatedAt, percent, reached, count, ... }); latest: the player's newest snapshot; history: their snapshots.
 * Returns { pct (0 to 100), pctText, done, total, badge, stats: { hours, days, netGp, perDay, hoursLeft, daysLeft } | null }.
 */
export function profilePlanProgress(plan, latest, history = null) {
  const snap = plan.snapshot
  const saved = snap?.plan?.goals?.length ? { ...snap.plan, statsAt: snap.plan.statsAt || plan.updatedAt } : null
  let status = null
  if (saved && latest?.skills) {
    try {
      const s = planStatus(saved, { latest, history })
      status = s.tracked ? s : null
    } catch {
      status = null
    }
  }
  const sum = snap?.summary
  let stats = null
  if (sum && sum.totalHours != null) {
    const perDay = saved?.hoursPerDay || 2
    const hoursLeft = status ? status.hoursLeft : null
    stats = { hours: sum.totalHours, days: sum.days, netGp: sum.netGp, perDay, hoursLeft, daysLeft: hoursLeft != null && perDay > 0 ? Math.ceil(hoursLeft / perDay) : null }
  }
  if (!status) return { pct: plan.percent, pctText: `${plan.percent}%`, done: plan.reached, total: plan.count, badge: null, stats }
  const complete = status.progress.complete
  return {
    pct: complete ? 100 : Math.floor(status.progress.timePct * 100),
    pctText: complete ? '100%' : planPctText(status.progress.timePct),
    done: status.progress.per.filter((x) => x.done).length,
    total: saved.goals.length,
    badge: planBadge(status),
    stats,
  }
}

/**
 * How a finished plan went, for the Completed section: when it was finished (ISO text, null when nothing says), the days it took from the plan's start,
 * and how many days sooner than its own schedule it came in. Only the whole plan (what the owner shares) has the goals and the start to tell from.
 */
export function profilePlanFinish(plan, history) {
  const snap = plan.snapshot
  const goals = snap?.plan?.goals || []
  const start = Date.parse(snap?.plan?.statsAt || '') || 0
  const at = completedAt(goals, history)
  // Never before the plan began.
  const when = at ? Math.max(at, start) : null
  const took = when && start ? Math.max(0, Math.round((when - start) / 86_400_000)) : null
  const planned = snap?.summary?.days
  return { completedAt: when ? new Date(when).toISOString() : null, tookDays: took, aheadDays: took != null && planned != null ? Math.round(planned - took) : 0 }
}
