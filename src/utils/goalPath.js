// The road from where a player is to the goal at the top of their profile: which methods, how long, and what comes after it.
import { blockedFor } from '@/utils/dashboard'
import { AUTO_FAST, DEFAULT_GP_VALUE, levelAtXp, planGoal } from '@/utils/planner'
import { liveGoalFor, resolveGoal } from '@/utils/plannerTools'
import { xpAtLevel } from '@/utils/xpLevels'

// The levels worth marking on the way up (92 is half the XP to 99).
const MARKS = [10, 20, 30, 40, 50, 60, 70, 80, 85, 90, 92, 95, 99]
// The most recent ones shown.
const MAX_MARKS = 5

/**
 * `path` is headerGoalView's: { skill, currentXp, targetXp } and, when the goal comes from a plan whose details were read,
 * { startXp, saved, plan, planId, shared, next }. Returns { own, route, past, pastQuests, next }: `own` says the plan's own choices are used (the owner, or a
 * plan shared in full); anyone else gets the fastest route, which gives nothing of theirs away. `route` is planGoal's answer from here; `past` the plan's steps below that, from where
 * it started (and `pastQuests` the quests it began with).
 */
export function goalRoute(path, { latest = null, isOwner = false } = {}) {
  const own = Boolean(path.saved && (isOwner || path.shared))
  const goal = own
    ? resolveGoal(liveGoalFor(path.saved, latest?.skills?.[path.skill]?.xp ?? path.currentXp), path.plan.globalStrategy || AUTO_FAST, path.plan.gpValue || DEFAULT_GP_VALUE)
    : { skill: path.skill, currentXp: path.currentXp, targetXp: path.targetXp, methodId: AUTO_FAST }
  // Methods this player cannot use yet are left out, as in the planner.
  const blockedMethodIds = blockedFor(own ? path.plan : { goals: [goal] }, latest)
  const route = planGoal({ ...goal, blockedMethodIds })
  return { own, route, ...history(own, path, { ...goal, blockedMethodIds }, route), next: own ? path.next : [] }
}

/** The plan's route from where it started, cut off at where the player is now. Only the plan's own: there is no history of a suggested route. */
function history(own, path, goal, route) {
  if (!own || !(path.startXp < route.currentXp)) return { past: [], pastQuests: [] }
  const whole = planGoal({ ...goal, currentXp: path.startXp })
  const past = whole.segments
    .filter((s) => s.fromXp < route.currentXp)
    .map((s) => ({ ...s, endLevel: levelAtXp(Math.min(s.toXp, route.currentXp), true) }))
  // Quests the plan began with, unless it still has some to do.
  return { past, pastQuests: route.questList?.length ? [] : whole.questList || [] }
}

/**
 * The levels passed since the goal started, and the level reached so far, each with when it was first seen in the tracked
 * history (oldest first), the latest MAX_MARKS of them. One reached before tracking began has no known day, so it is left out.
 */
export function goalMilestones(path, { latest = null, history = [] } = {}) {
  const { skill } = path
  const from = levelAtXp(path.startXp, true)
  const to = levelAtXp(Math.max(path.currentXp, latest?.skills?.[skill]?.xp ?? 0), true)
  const levels = MARKS.filter((l) => l > from && l <= to)
  if (to > from && !levels.includes(to)) levels.push(to)
  return levels
    .sort((a, b) => a - b)
    .flatMap((level) => {
      const i = (history || []).findIndex((s) => s.skills?.[skill]?.xp >= xpAtLevel(level))
      // Already there in the very first snapshot: reached at some unknown time before it.
      return i > 0 ? [{ level, at: history[i].capturedAt }] : []
    })
    .slice(-MAX_MARKS)
}

/**
 * The planner address that copies this goal for the visitor: the skill and target, worked out from their own stats. The plan's methods for it go
 * with it when they can be seen (`own`, see goalRoute); a rate of the owner's own never does. `by` is whose goal it was, for the credit.
 */
export function copyGoalLink(path, { own = false, by = '' } = {}) {
  const saved = own ? path.saved : null
  const method = saved?.methodId && saved.methodId !== 'custom' ? saved.methodId : 'global'
  const ranges = (saved?.overrides || []).filter((o) => o.methodId !== 'custom').map((o) => `${o.fromLevel}:${o.toLevel}:${o.methodId}`).join('.')
  // One goal of a plan link: skill~from~to~method~rate~quests~level ranges (see encodePlan).
  const copy = [path.skill, 0, path.targetXp, method, '', '', ranges].join('~')
  return { name: 'plannerNew', query: { copy, by, ...(saved && path.plan.globalStrategy && { s: path.plan.globalStrategy }) } }
}
