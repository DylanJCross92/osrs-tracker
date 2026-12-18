// The training methods that answer a search such as "afk mining" (utils/searchIntent.js), for one account: what its levels, answers and
// account rules allow. Pure.
import { methodsForSkill } from '@/data/trainingMethods'
import { methodFits } from '@/utils/builds'
import { freeMethodIds } from '@/utils/membership'
import { gpPerHourAt } from '@/utils/methodPricing'
import { rateAt } from '@/utils/methodRates'
import { methodAvailability } from '@/utils/requirements'

/** The heading for what was asked: "AFK training", "Money-making AFK Mining training". */
export function trainingLabel({ afk, profit, cheap, fast, skills = [] }) {
  const what = skills.length === 1 ? `${skills[0]} ` : skills.length === 3 && skills.includes('Attack') ? 'melee ' : ''
  if (profit) return `Money-making ${afk ? 'AFK ' : ''}${what}training`
  if (cheap) return `${afk ? 'AFK ' : ''}${what}training that costs nothing`.replace(/^./, (c) => c.toUpperCase())
  if (afk) return `AFK ${what}training`
  return fast ? `Fastest ${what}training` : `${what}training`.replace(/^./, (c) => c.toUpperCase())
}

/**
 * [{ skill, method, level, rate, gp, later }]. With skills named, every method that fits, the ones usable now first and the higher-level
 * ones (`later`) after; with none named, the best one for each skill. `levels` is { Skill: level }, or null with no player (then level 1).
 */
export function trainingPicks(ask, { skills, levels = null, confirmations = {}, account = {} }) {
  const free = account.members === false
  const named = ask.skills.length > 0
  const out = []
  for (const skill of named ? ask.skills : skills) {
    const level = levels?.[skill] || 1
    const allowed = free ? new Set(freeMethodIds(skill)) : null
    let pool = methodsForSkill(skill).filter((m) => (!allowed || allowed.has(m.id)) && methodFits(m, account) && !(m.maxLevel != null && m.maxLevel < level))
    pool = pool.filter((m) => methodAvailability(m, { levels: levels || {}, confirmations }).state !== 'blocked' || m.minLevel > level)
    if (ask.afk) {
      const idle = pool.filter((m) => m.intensity === 'AFK')
      // A skill with nothing idle, asked for by name, offers its low-effort ways instead of nothing.
      pool = idle.length || !named ? idle : pool.filter((m) => m.intensity === 'Low')
    }
    let picks = pool.map((method) => {
      const at = Math.max(level, method.minLevel)
      return { skill, method, level, rate: rateAt(method, at), gp: gpPerHourAt(method, at), later: method.minLevel > level }
    })
    if (ask.profit) picks = picks.filter((p) => p.gp > 0)
    else if (ask.cheap) picks = picks.filter((p) => p.gp != null && p.gp >= 0)
    const best = (a, b) => (ask.profit ? b.gp - a.gp : b.rate - a.rate)
    const now = picks.filter((p) => !p.later).sort(best)
    const later = picks.filter((p) => p.later).sort((a, b) => a.method.minLevel - b.method.minLevel || best(a, b))
    if (named) out.push(...now, ...later)
    else if (now.length) out.push(now[0])
    else if (later.length && !levels) out.push(later[0])
  }
  // Across skills the money is the one figure that compares.
  if (ask.profit && !named) out.sort((a, b) => a.later - b.later || b.gp - a.gp)
  return out
}
