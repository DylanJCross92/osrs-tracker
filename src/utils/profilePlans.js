// How a plan shown on a profile stands, for its card and for its page, worked out the way the planner and the dashboard do (utils/dashboard.js planStatus), so the
// card, the opened plan and the planner all say the same thing. Without the whole plan (the owner has not shared it) it falls back to the simple progress the
// server worked out from the plan's goals.
import { planBadge, planPctText, planStatus } from '@/utils/dashboard'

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
