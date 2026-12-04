// The "XP line" under the header: how far the viewer's player is toward one next level. Pure, so it can be tested without a page.
import { SKILL_NAMES } from '@/utils/osrsSkills'
import { levelAtXp, xpAtLevel } from '@/utils/xpLevels'

/**
 * { skill, next, pct (0-99), toGo } for the skill with the most XP gained today (`today`: { skill: xp }), or with nothing gained today
 * the skill closest to its next level. Skills at 99 or without XP are left out. Null when there is nothing to show.
 */
export function nextLevelLine(skills, today = null) {
  const open = []
  for (const skill of SKILL_NAMES) {
    const xp = Number(skills?.[skill]?.xp)
    if (!(xp > 0)) continue
    const level = levelAtXp(xp)
    if (level >= 99) continue
    const base = xpAtLevel(level)
    const target = xpAtLevel(level + 1)
    open.push({ skill, next: level + 1, share: (xp - base) / (target - base), toGo: target - xp, gained: Number(today?.[skill]) || 0 })
  }
  if (!open.length) return null
  open.sort((a, b) => b.gained - a.gained || b.share - a.share)
  const { skill, next, share, toGo } = open[0]
  // Never "100%": the level is not reached yet.
  return { skill, next, toGo, pct: Math.min(99, Math.max(0, Math.floor(share * 100))) }
}
