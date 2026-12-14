// Recommended plans for a player: ready-made sets of goals built from their own stats. Nothing here is stored, the plans are
// worked out from the player's current XP each time, so they always start from where the player really is.
import { FIGHTING_SKILLS } from '@/utils/planner'
import { SKILL_NAMES } from '@/utils/osrsSkills'
import { SKILL_CATEGORIES } from '@/utils/plannerTools'
import { MAX_VIRTUAL_LEVEL, MAX_XP, levelAtXp, xpAtLevel } from '@/utils/planner'
import { buildOf } from '@/data/builds'
import { buildMaxTotal, isLocked, skillCap } from '@/utils/builds'

export const MAX_LEVEL = 99
export const MAX_TOTAL = SKILL_NAMES.length * MAX_LEVEL
const LEVEL_TARGETS = [70, 80, 90, 99]
const TOTAL_TARGETS = [1250, 1500, 1750, 2000, 2100, 2200, 2300, MAX_TOTAL]

// A skill nobody has trained starts at level 1 (Hitpoints at 10), which is what a missing or unranked hiscores entry means.
const startXp = (skill) => xpAtLevel(skill === 'Hitpoints' ? 10 : 1)

/** [{ skill, xp, level }] for every skill, from a hiscores skills object like { Mining: { xp, level }, ... } (or null for a new player). */
export function skillStates(skills) {
  return SKILL_NAMES.map((skill) => {
    const raw = skills?.[skill]?.xp
    const xp = Number.isFinite(raw) && raw >= startXp(skill) ? raw : startXp(skill)
    return { skill, xp, level: Math.min(levelAtXp(xp), MAX_LEVEL) }
  })
}

// Past 99: for players who have everything at 99, the only goals left are virtual levels and 200M XP.
const goalToXp = (state, targetXp) => ({ skill: state.skill, currentXp: state.xp, targetXp, methodId: 'global', customXpPerHour: 0, quests: [] })
const goalFor = (state, targetLevel) => ({ skill: state.skill, currentXp: state.xp, targetXp: xpAtLevel(targetLevel), methodId: 'global', customXpPerHour: 0, quests: [] })
const remaining = (g) => g.targetXp - g.currentXp
// Quickest wins first, so the plan's timeline starts finishing goals soon.
const byQuickest = (a, b) => remaining(a) - remaining(b)

// Hitpoints comes with fighting: every point of damage gives the combat skill 4 xp and Hitpoints 1.33, a third as much. A plan that trains Attack, Strength, Defence
// or Ranged by enough for the Hitpoints it asks for has no steps for Hitpoints of its own (its hours would be counted twice). The same rule the smart planner uses.
export function withoutCoveredHitpoints(goals) {
  const fighting = goals.reduce((sum, g) => sum + (FIGHTING_SKILLS.includes(g.skill) ? remaining(g) : 0), 0)
  const hp = goals.find((g) => g.skill === 'Hitpoints')
  return hp && remaining(hp) <= fighting / 3 ? goals.filter((g) => g !== hp) : goals
}
const HP_NOTE = ' Hitpoints levels alongside the combat skills, so it has no steps of its own.'

function describe(goals) {
  return { skillCount: goals.length, xpNeeded: goals.reduce((sum, g) => sum + remaining(g), 0) }
}

/**
 * Every listed skill (default all) that is below `level`, taken up to it. For a build (see data/builds.js) the skills it never trains are left out
 * and a skill that stops short of `level` is taken to where the build stops it.
 */
export function levelPlan(states, level, skills = null, build = 'main') {
  const to = (s) => Math.min(level, skillCap(build, s.skill))
  return states
    .filter((s) => (!skills || skills.includes(s.skill)) && !isLocked(build, s.skill) && s.level < to(s))
    .map((s) => goalFor(s, to(s)))
    .sort(byQuickest)
}

/**
 * The cheapest way, in XP, to reach a total level: keep taking whichever single level costs the least XP across all skills.
 * Each skill's levels cost more as it goes up, so this greedy choice is the true minimum. Returns goals (only skills that
 * need to move) or null when the target is already reached or out of reach.
 */
export function totalLevelPlan(states, targetTotal, build = 'main') {
  const now = states.reduce((sum, s) => sum + s.level, 0)
  if (targetTotal <= now || targetTotal > buildMaxTotal(build)) return null
  const level = Object.fromEntries(states.map((s) => [s.skill, s.level]))
  // The first step in a skill is measured from the XP the player really has, later steps from the level table.
  const cost = (s) => (level[s.skill] === s.level ? xpAtLevel(level[s.skill] + 1) - s.xp : xpAtLevel(level[s.skill] + 1) - xpAtLevel(level[s.skill]))
  let total = now
  while (total < targetTotal) {
    let best = null
    for (const s of states) {
      if (level[s.skill] >= skillCap(build, s.skill)) continue
      const c = cost(s)
      if (best === null || c < best.c) best = { s, c }
    }
    if (!best) return null
    level[best.s.skill] += 1
    total += 1
  }
  return states.filter((s) => level[s.skill] > s.level).map((s) => goalFor(s, level[s.skill])).sort(byQuickest)
}

const fmt = (n) => n.toLocaleString('en-US')

/**
 * The whole catalogue for a player, in a sensible order. Plans that are already done are left out.
 * `rules` is the account, { build, members } (or just a build key): a free-to-play account only gets plans for the free skills.
 * Each: { id, kind: 'levels' | 'combat' | 'total', title, description, goals, skillCount, xpNeeded }
 */
export function recommendedPlans(skills, rules = 'main', { keepHitpoints = false } = {}) {
  const build = typeof rules === 'object' && rules ? { build: rules.build ?? 'main', members: rules.members !== false } : { build: rules || 'main', members: true }
  const free = !build.members
  const states = skillStates(skills)
  const total = states.reduce((sum, s) => sum + s.level, 0)
  const maxTotal = buildMaxTotal(build)
  const b = buildOf(build.build)
  const plain = b.key === 'main'
  const out = []
  const add = (plan) => {
    const goals = keepHitpoints ? plan.goals : withoutCoveredHitpoints(plan.goals)
    if (goals.length) out.push({ ...plan, goals, ...(goals.length < plan.goals.length ? { description: plan.description + HP_NOTE } : {}), ...describe(goals) })
  }
  // What a build adds to a plan's words, so it says who it is for.
  const note = (plain ? '' : ` ${b.planNote}`) + (free ? ' Free-to-play skills only.' : '')

  for (const level of LEVEL_TARGETS) {
    const maxed = level === MAX_LEVEL
    add({
      id: `all-${level}`,
      kind: 'levels',
      title: plain ? (free ? (maxed ? 'Max your free-to-play skills to 99' : `All free-to-play skills to ${level}`) : maxed ? 'Max your account: all skills to 99' : `All skills to ${level}`) : maxed ? b.maxTitle : `All ${b.noun} skills to ${level}`,
      description: (maxed ? 'Every skill to 99. The long road, in an order that helps each skill along.' : `Bring every skill up to level ${level}, in an order that helps each skill along.`) + note,
      goals: levelPlan(states, level, null, build),
    })
  }
  add({
    id: 'combat-99',
    kind: 'combat',
    title: plain ? 'Combat skills to 99' : b.combatTitle,
    description: plain ? 'Attack, Strength, Defence, Hitpoints, Ranged, Prayer and Magic, all the way to 99.' + note : b.combatText + (free ? ' Free-to-play skills only.' : ''),
    goals: levelPlan(states, MAX_LEVEL, SKILL_CATEGORIES.combat.skills, build),
  })
  // Only once every skill is at its top (a total level of 2,376 for a plain account): the goals that come after maxing. A build's capped skills stay out.
  if (total >= maxTotal) {
    const free = states.filter((st) => skillCap(build, st.skill) >= MAX_LEVEL)
    const toXp = (xp) => free.filter((st) => st.xp < xp).map((st) => goalToXp(st, xp)).sort(byQuickest)
    add({
      id: 'virtual-126',
      kind: 'levels',
      title: `All skills to ${MAX_VIRTUAL_LEVEL} (virtual max)`,
      description: 'Past 99 every skill keeps levelling, up to virtual level 126. Quickest skills first.' + note,
      goals: toXp(xpAtLevel(MAX_VIRTUAL_LEVEL)),
    })
    add({
      id: 'xp-200m',
      kind: 'levels',
      title: '200M XP in every skill',
      description: 'The ultimate completionist goal: every skill to the 200 million XP cap.' + note,
      goals: toXp(MAX_XP),
    })
  }
  for (const target of [...TOTAL_TARGETS.filter((t) => t < maxTotal), maxTotal]) {
    const goals = totalLevelPlan(states, target, build)
    if (goals) {
      add({
        id: `total-${target}`,
        kind: 'total',
        title: target === maxTotal ? `Max total level (${fmt(target)})` : `Total level ${fmt(target)}`,
        description: `${fmt(target - total)} levels to go. Takes the cheapest levels first, wherever they are, so you reach ${fmt(target)} with the least XP.` + note,
        goals,
        targetTotal: target,
      })
    }
  }
  return out
}

// The plans a brand new planner leads with. Any that are already done for the player are replaced by the next nearest plans.
export const FEATURED_IDS = ['all-70', 'combat-99', 'all-99']

/** The few plans to lead with on an empty planner: All skills to 70, Combat to 99, Max account (when they still apply). */
export function featuredPlans(plans, count = FEATURED_IDS.length) {
  const picked = FEATURED_IDS.map((id) => plans.find((p) => p.id === id)).filter(Boolean)
  for (const p of suggestedPlans(plans, plans.length)) {
    if (picked.length >= count) break
    if (!picked.includes(p)) picked.push(p)
  }
  return picked.slice(0, count)
}

/** A short list worth showing when someone already has plans: the nearest few of each kind. */
export function suggestedPlans(plans, limit = 4) {
  const byXp = (a, b) => a.xpNeeded - b.xpNeeded
  const levels = plans.filter((p) => p.kind === 'levels').sort(byXp)
  const totals = plans.filter((p) => p.kind === 'total').sort(byXp)
  const combat = plans.filter((p) => p.kind === 'combat')
  const picked = [...levels.slice(0, 2), ...totals.slice(0, 1), ...combat.slice(0, 1), ...levels.slice(2), ...totals.slice(1)]
  return picked.slice(0, limit)
}

export const MODAL_CAP = 6

// Keep a list to `cap` entries, spread across its whole range (first, last and evenly between) so the choice still runs from near to far.
function spread(list, cap) {
  if (list.length <= cap) return list
  return Array.from({ length: cap }, (_, i) => list[Math.round((i * (list.length - 1)) / (cap - 1))])
}

/**
 * The plans for the "all plans" window, in two short groups instead of one long list:
 * skill goals (every skill to a level, combat, and the virtual-level goals) and total level goals (spread across the range).
 */
export function groupedPlans(plans, cap = MODAL_CAP) {
  const skillGoals = plans.filter((p) => p.kind !== 'total')
  const totals = plans.filter((p) => p.kind === 'total')
  return { skills: spread(skillGoals, cap), totals: spread(totals, cap) }
}

// The names a plan has when nobody has named it.
const UNNAMED = new Set(['', 'Shared plan', 'My training plan', 'Training plan'])

/**
 * What to call a plan: its own name or, when nobody has named it, the ready-made plan its goals make up ('' when neither).
 * A plan can lose its name on the way (a shared link, an old reload), so this reads it back from the goals. `skills` are the player's
 * stats when known, so a ready-made plan with some skills already done is still recognised.
 */
export function planTitle(name, goals = [], skills = null, rules = 'main') {
  if (!UNNAMED.has(String(name || '').trim())) return name
  if (goals.length < 2) return ''
  const key = (list) => list.filter((g) => g.skill !== 'Hitpoints').map((g) => `${g.skill}:${g.targetXp}`).sort().join()
  const mine = key(goals)
  const ready = [...(skills ? recommendedPlans(skills, rules) : []), ...recommendedPlans({}, rules)]
  return ready.find((p) => (p.kind === 'levels' || p.kind === 'combat') && key(p.goals) === mine)?.title || ''
}
