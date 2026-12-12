// How much skilling a set of levels is: the skills still to train and about how many hours that takes, worked out the way the planner does (its
// fastest routes, from the player's own XP, or from level 1 with none). Kept apart from requirementPlan.js so that file stays light.
import { goalsForLevels } from '@/utils/requirementPlan'
import { resolveGoal, summarizePlan } from '@/utils/plannerTools'
import { AUTO_FAST, DEFAULT_GP_VALUE, levelAtXp, planGoal } from '@/utils/planner'

/** { skills, hours } for a { Skill: level } map; `xp` is { Skill: xp } or null to start from level 1. */
export function skillingFor(levels, xp = null) {
  const goals = goalsForLevels(levels, xp)
  if (!goals.length) return { skills: 0, hours: 0 }
  const sum = summarizePlan({ goals, globalStrategy: AUTO_FAST, gpValue: DEFAULT_GP_VALUE, hoursPerDay: 2 })
  return { skills: goals.length, hours: Number.isFinite(sum.totalHours) ? sum.totalHours : 0 }
}

/**
 * The skilling for a { Skill: level } map, skill by skill: { rows: [{ skill, from, to, xp, hours }], totalHours, totalXp }, biggest jump first. Worked out the
 * way skillingFor is (the planner's fastest routes), so the two agree.
 */
export function skillingBreakdown(levels, xp = null) {
  const rows = goalsForLevels(levels, xp).map((g) => {
    const plan = planGoal(resolveGoal(g, AUTO_FAST, DEFAULT_GP_VALUE))
    return { skill: g.skill, from: levelAtXp(g.currentXp, true), to: levelAtXp(g.targetXp, true), xp: plan.remainingXp ?? g.targetXp - g.currentXp, hours: Number.isFinite(plan.hours) ? plan.hours : 0 }
  })
  return { rows, totalHours: rows.reduce((n, r) => n + r.hours, 0), totalXp: rows.reduce((n, r) => n + r.xp, 0) }
}

/** "about 40 h", "about 8.5 h", "under 1 h" for a number of hours. */
export function formatSkillHours(hours) {
  if (!(hours > 0)) return '0 h'
  if (hours < 1) return 'under 1 h'
  return `${hours < 10 ? Math.round(hours * 10) / 10 : Math.round(hours).toLocaleString('en-US')} h`
}
