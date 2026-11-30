import { combatLevel } from '@/utils/combat'
import { SKILL_NAMES } from '@/utils/osrsSkills'

const COMBAT = ['Attack', 'Strength', 'Defence', 'Hitpoints', 'Ranged', 'Prayer', 'Magic']

/**
 * The first recap shown to someone who has just claimed a profile: where the player stands now, and (once there is a week of tracking) what the
 * week held. `latest` is the newest snapshot ({ overallLevel, overallXp, skills: { Skill: { level, xp } } }); `days` the week's days from
 * weekDaysFrom ({ label, xp }). Returns null when there are no stats yet.
 */
export function firstRecap({ latest, days = [] } = {}) {
  if (!latest) return null
  const skills = latest.skills || {}
  let top = null
  let maxed = 0
  for (const name of SKILL_NAMES) {
    if (name === 'Overall') continue
    const s = skills[name]
    if (!s) continue
    if (s.level >= 99) maxed++
    if (!top || (s.xp || 0) > top.xp) top = { skill: name, level: s.level, xp: s.xp || 0 }
  }
  const levels = {}
  for (const name of COMBAT) if (Number.isFinite(skills[name]?.level)) levels[name] = skills[name].level
  const weekXp = days.reduce((sum, d) => sum + (d.xp || 0), 0)
  const best = days.reduce((b, d) => ((d.xp || 0) > (b?.xp || 0) ? d : b), null)
  return {
    totalLevel: latest.overallLevel,
    totalXp: latest.overallXp,
    combat: Object.keys(levels).length ? combatLevel(levels) : 0,
    top,
    maxed,
    weekXp,
    hasWeek: weekXp > 0,
    bestDay: best && best.xp > 0 ? { label: best.label, xp: best.xp } : null,
  }
}
