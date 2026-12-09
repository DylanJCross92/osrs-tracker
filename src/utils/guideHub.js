// What the guides page says about a player: which skill to look at first, the best place in each skill right now, how much of it is open to them and what
// opens next. Pure. It only reads what utils/guides.js already works out (the planner's own requirement rules and the catalog's rates), so the page and the
// planner cannot disagree and nothing here is a made-up figure.
import { LOCKED, OPEN, UNCONFIRMED, bestNow, levelOf, planFor, spotMethods, spotViews } from '@/utils/guides'
import { UNMET } from '@/utils/requirements'
import { encodePlan, formatNum, planGoal, planQuery } from '@/utils/planner'
import { resolveGoal } from '@/utils/plannerTools'
import { rateAt } from '@/utils/methodRates'
import { xpAtLevel } from '@/utils/xpLevels'

/** How the skills are grouped on the page's filter. */
export const SKILL_GROUPS = {
  Gathering: ['Farming', 'Mining', 'Woodcutting', 'Fishing', 'Hunter'],
}
export const groupOf = (skill) => (SKILL_GROUPS.Gathering.includes(skill) ? 'Gathering' : 'Other')

/**
 * The closest thing a player has not opened yet: the locked spot that is only short of levels (the fewest levels away), else the first one that wants a quest or
 * something else. { spot, needs: ['60 Mining'], levelsAway } or null when nothing is locked.
 */
export function nextUnlock(views, ctx = {}) {
  let best = null
  for (const v of views) {
    if (v.state !== LOCKED) continue
    const unmet = v.items.filter((i) => i.status === UNMET)
    if (!unmet.length) continue
    const onlyLevels = unmet.every((i) => i.req.kind === 'skill')
    const away = onlyLevels ? unmet.reduce((n, i) => n + Math.max(0, i.req.level - (ctx.levels?.[i.req.skill] ?? 0)), 0) : Infinity
    const score = onlyLevels ? away : 1000 + unmet.length
    if (!best || score < best.score) best = { score, spot: v.spot, needs: unmet.map((i) => i.req.label), levelsAway: onlyLevels ? away : null }
  }
  return best ? { spot: best.spot, needs: best.needs, levelsAway: best.levelsAway } : null
}

/** How many spots are open, need checking and are locked: the counts under each skill card. */
export function countStates(views) {
  const n = { open: 0, unconfirmed: 0, locked: 0, total: views.length }
  for (const v of views) n[v.state === OPEN ? 'open' : v.state === UNCONFIRMED ? 'unconfirmed' : 'locked']++
  return n
}

/**
 * The method the player's own plans train a skill with at a level (newest plan first, the first one that still has this skill to do): the planner works out which
 * method it uses at that level, whether they picked one or left it to a strategy. { method, planName } or null.
 */
export function plannedMethod(plans, skill, level) {
  const xp = xpAtLevel(level)
  for (const p of plans || []) {
    const goal = (p.goals || []).find((g) => g.skill === skill && Number(g.targetXp) > xp)
    if (!goal) continue
    // From where they are now, with no quest rewards counted, so the first piece of the route is what is used at this level.
    const done = planGoal(resolveGoal({ ...goal, currentXp: xp, quests: [], farmRuns: goal.farmRuns || null }, p.globalStrategy, p.gpValue))
    const seg = done.segments.find((x) => x.method?.id)
    if (seg) return { method: seg.method, planName: p.name || 'your plan' }
  }
  return null
}

// Every way to train at a level that the player is not locked out of, with where, best XP first (the ones that are open ahead of those still to check).
function waysAt(guide, level, ctx) {
  const out = []
  for (const spot of guide.spots) {
    for (const way of spotMethods(spot, ctx)) {
      const m = way.method
      if (!m || way.state === LOCKED || level < m.minLevel || (m.maxLevel != null && level > m.maxLevel)) continue
      out.push({ spot, method: m, state: way.state, xpPerHour: rateAt(m, level) })
    }
  }
  return out.sort((a, b) => (a.state === OPEN ? 0 : 1) - (b.state === OPEN ? 0 : 1) || b.xpPerHour - a.xpPerHour)
}

/**
 * The best place to train a skill now, or null when we do not know the player's level. A guide with runs (Farming) recommends its first run. For the rest it is
 * the method their own plan uses at their level, else the fastest way open to them; `secondary` is the next best place. `why` says how it was picked.
 */
export function recommendFor(guide, ctx = {}, plans = []) {
  const level = levelOf(guide, ctx)
  if (level == null) return null
  if (guide.routes?.length) {
    const plan = planFor(guide, { ctx, level })
    if (!plan.steps.length) return null
    const first = plan.steps[0]
    return {
      guide,
      level,
      spotId: first.spot.id,
      name: plan.route.name,
      state: plan.steps.every((s) => s.state === OPEN) ? OPEN : UNCONFIRMED,
      facts: [`${plan.steps.length} stops`, plan.summary?.xp ? `about ${formatNum(Math.round(plan.summary.xp))} XP a run` : ''].filter(Boolean),
      why: `Your suggested ${guide.skill} run at level ${level}, starting at ${first.spot.name}.`,
      method: null,
      source: 'best',
      secondary: null,
    }
  }
  const ways = waysAt(guide, level, ctx)
  const planned = plannedMethod(plans, guide.skill, level)
  // The planned method's place, if it is on this guide's map and the player is not locked out of it.
  const mine = planned ? ways.find((w) => w.method.id === planned.method.id) : null
  let primary = mine
  let source = 'plan'
  if (!primary) {
    const best = bestNow(guide, level, ctx)
    if (!best) return null
    primary = { spot: best.spot, method: best.method, state: best.unconfirmed ? UNCONFIRMED : OPEN, xpPerHour: best.xpPerHour }
    source = 'best'
  }
  const other = ways.find((w) => w.spot.id !== primary.spot.id && w.state === OPEN)
  const unconfirmed = primary.state !== OPEN
  return {
    guide,
    level,
    spotId: primary.spot.id,
    name: primary.spot.name,
    state: unconfirmed ? UNCONFIRMED : OPEN,
    method: primary.method,
    source,
    planName: source === 'plan' ? planned.planName : '',
    facts: [primary.method.name === primary.spot.name ? '' : primary.method.name, `${formatNum(Math.round(primary.xpPerHour))} XP/hr`, `${primary.method.intensity} intensity`].filter(Boolean),
    why:
      source === 'plan'
        ? `The method your plan "${planned.planName}" uses for ${guide.skill} at level ${level}.`
        : `The fastest ${guide.skill} method open to you at level ${level}${unconfirmed ? ', once you confirm what it needs' : ''}. Rates are the planner's own estimates.`,
    secondary: other ? { spotId: other.spot.id, name: other.spot.name, method: other.method, xpPerHour: other.xpPerHour } : null,
  }
}

/** Every guide's card on the hub: counts, recommendation and next unlock, for the player in `ctx` (`ctx.levels` empty for a guest). */
export function hubSummary(guides, ctx = {}, plans = []) {
  return guides.map((guide) => {
    const level = levelOf(guide, ctx)
    const views = spotViews(guide, ctx)
    return { guide, level, views, counts: countStates(views), recommend: recommendFor(guide, ctx, plans), unlock: level == null ? null : nextUnlock(views, ctx) }
  })
}

/** The skill of the first goal the player is still working on in their saved plans (newest plan first), if it has a guide: { skill, planName }. */
export function activeGoal(plans, guides) {
  const skills = new Set(guides.map((g) => g.skill))
  for (const p of plans || []) {
    const goal = (p.goals || []).find((g) => skills.has(g.skill) && Number(g.targetXp) > Number(g.currentXp))
    if (goal) return { skill: goal.skill, planName: p.name || 'your plan' }
  }
  return null
}

/** The planner opened on a method, from the player's level to the last level it covers ('' when they are already past it). */
export function planHref(method, { level = 1, username = '', from = 'guide-map' } = {}) {
  const start = Math.max(1, Math.min(99, Math.max(level, method.minLevel)))
  const end = Math.min(99, method.maxLevel ?? 99)
  if (end <= start) return ''
  const params = encodePlan({ username, hoursPerDay: 2, goals: [{ skill: method.skill, currentXp: xpAtLevel(start), targetXp: xpAtLevel(end), methodId: method.id, quests: [], overrides: [] }] })
  params.set('from', from)
  return `/planner/new?${planQuery(params)}`
}
