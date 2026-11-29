import { levelAtXp } from '@/utils/xpLevels'
import { lockReason, skillCap } from '@/utils/builds'

// Attack, Strength and Defence are trained together, not one after the other. The OSRS Wiki's melee guides say to keep them balanced until you
// can use the weapon you are after (free-to-play: Attack and Strength roughly equal before 40, the rune weapons; members: dragon weapons at 60
// Attack, and the guide's NMZ example holds Attack and Defence at 60 while Strength goes on), then finish Strength first, then Attack, then
// Defence, which can lag behind (bring more food). Pure, no storage. Each skill still has its own goal and its own time; this only says in which
// order to raise the levels, so it never changes a total.

/** The skills trained together, in the order each round raises them (Strength first: it raises the max hit). */
export const MELEE = ['Strength', 'Attack', 'Defence']
const STEP = 20 // levels per round while the skills are kept close

/**
 * goals: [{ skill, currentXp, targetXp }]; rules: the account ({ members, build }). Returns null when fewer than two of the three still have
 * levels to train, else { stages: [{ skill, from, to }], balancedTo, hitpoints } where stages is the order to train in.
 * A skill the account never trains (Defence for a 1 Defence pure, every combat skill for a skiller, anything members-only when free-to-play) is
 * left out, and one that stops early (a zerker's Defence at 45) stops there.
 */
export function meleeOrder(goals, rules = {}) {
  const members = rules.members !== false
  const balancedTo = members ? 60 : 40
  const by = new Map()
  for (const g of goals || []) {
    if (!MELEE.includes(g.skill) || lockReason(rules, g.skill)) continue
    const from = levelAtXp(g.currentXp || 0, true)
    const to = Math.min(levelAtXp(g.targetXp || 0, true), skillCap(rules, g.skill))
    if (to > from) by.set(g.skill, { skill: g.skill, level: from, to })
  }
  if (by.size < 2) return null

  const stages = []
  const raise = (x, level) => {
    const next = Math.min(x.to, level)
    if (next <= x.level) return
    const last = stages[stages.length - 1]
    if (last && last.skill === x.skill && last.to === x.level) last.to = next
    else stages.push({ skill: x.skill, from: x.level, to: next })
    x.level = next
  }
  // Rounds of up to 20 levels, each skill in turn, until the weapons worth having are open...
  for (let c = STEP; c <= balancedTo; c += STEP) for (const s of MELEE) if (by.has(s)) raise(by.get(s), c)
  // ...then Strength to its goal, then Attack, then Defence.
  for (const s of MELEE) if (by.has(s)) raise(by.get(s), by.get(s).to)

  const hitpoints = (goals || []).some((g) => g.skill === 'Hitpoints' && levelAtXp(g.targetXp || 0, true) > levelAtXp(g.currentXp || 0, true))
  return { stages, balancedTo, hitpoints, split: stages.length > by.size }
}
