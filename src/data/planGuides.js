// Plan guide pages such as /plans/max-cape: how long and how much XP a whole-account goal takes, worked out by the same
// engine as the Account Planner and based on a brand new account, with a button that opens the planner with the plan
// already filled in. Because the numbers come from the planner, they cannot drift from what it shows. The build also runs
// this module (see vite.config.js) to give the server crawler-readable HTML and structured data for every page.
import { AUTO_FAST, DEFAULT_GP_VALUE, encodePlan, planQuery, formatGp, formatHours, formatNum, levelAtXp, planGoal, planTotals } from '@/utils/planner'
import { resolveGoal } from '@/utils/plannerTools'
import { recommendedPlans, skillStates } from '@/utils/recommendedPlans'
import { blockedMethodIds } from '@/utils/requirements'
import { getMethod, methodsForSkill } from '@/data/trainingMethods'
import { hasMethodPage, methodPath } from '@/data/methodPages'
import { SKILL_INFO } from '@/data/skillInfo'
import { findGoal, goalSlug } from '@/data/calculatorGoals'

export const PLANS_PATH = '/plans'
const HOURS = [2, 4]
/** The daily paces a plan's length is given for. */
export const PACE_HOURS = [1, 2, 3, 4, 6]
const SKILL_SLUG = Object.fromEntries(SKILL_INFO.map((i) => [i.name, i.slug]))

// Which of the planner's ready-made plans get a page, and the words searchers use for them.
export const GUIDE_DEFS = [
  { slug: 'max-cape', planId: 'all-99', name: 'Max cape', h1: 'OSRS Max Cape Calculator: Plan 99 in Every Skill', title: 'OSRS Max Cape Calculator: Time, XP & Cost to Max | TickGains', q: 'get a max cape', short: 'Every skill to 99, quickest wins first.' },
  { slug: 'all-90s', planId: 'all-90', name: 'All 90s', h1: 'OSRS Plan: Every Skill to Level 90', q: 'get 90 in every skill', short: 'A strong mid-game account.' },
  { slug: 'all-80s', planId: 'all-80', name: 'All 80s', h1: 'OSRS Plan: Every Skill to Level 80', q: 'get 80 in every skill', short: 'The usual stopping point before the long grinds.' },
  { slug: 'all-70s', planId: 'all-70', name: 'All 70s', h1: 'OSRS Plan: Every Skill to Level 70', q: 'get 70 in every skill', short: 'A well-rounded account fast.' },
  { slug: 'combat-99s', planId: 'combat-99', name: 'Combat 99s', h1: 'OSRS Plan: All Combat Skills to 99', q: 'get 99 in every combat skill', short: 'Attack, Strength, Defence, Hitpoints, Ranged, Prayer and Magic.' },
  { slug: 'total-level-1250', planId: 'total-1250', name: 'Total level 1,250', h1: 'OSRS Plan: Total Level 1,250', q: 'reach total level 1,250', short: 'The cheapest levels first.' },
  { slug: 'total-level-1500', planId: 'total-1500', name: 'Total level 1,500', h1: 'OSRS Plan: Total Level 1,500', q: 'reach total level 1,500', short: 'The cheapest levels first.' },
  { slug: 'total-level-1750', planId: 'total-1750', name: 'Total level 1,750', h1: 'OSRS Plan: Total Level 1,750', q: 'reach total level 1,750', short: 'The cheapest levels first.' },
  { slug: 'total-level-2000', planId: 'total-2000', name: 'Total level 2,000', h1: 'OSRS Plan: Total Level 2,000', q: 'reach total level 2,000', short: 'The cheapest levels first.' },
  { slug: 'total-level-2100', planId: 'total-2100', name: 'Total level 2,100', h1: 'OSRS Plan: Total Level 2,100', q: 'reach total level 2,100', short: 'The cheapest levels first.' },
  { slug: 'total-level-2200', planId: 'total-2200', name: 'Total level 2,200', h1: 'OSRS Plan: Total Level 2,200', q: 'reach total level 2,200', short: 'The cheapest levels first.' },
  { slug: 'total-level-2300', planId: 'total-2300', name: 'Total level 2,300', h1: 'OSRS Plan: Total Level 2,300', q: 'reach total level 2,300', short: 'Close to maxed: the long grinds are what is left.' },
]
export const guideDef = (slug) => GUIDE_DEFS.find((g) => g.slug === String(slug || '').toLowerCase()) || null
export const guidePath = (slug) => `${PLANS_PATH}/${slug}`

const days = (hours, perDay) => Math.max(Math.ceil(hours / perDay), 1).toLocaleString('en-US')
const money = (gp) => formatGp(Math.abs(gp)).replace(/^[+-]/, '')

/** The methods a skill's route passes through, in order, each linked to its own page when it has one. */
export function methodsOf(segments) {
  const out = []
  for (const s of segments) {
    if (!s.method) continue
    const last = out[out.length - 1]
    if (last && last.name === s.method.name) {
      last.to = s.endLevel
      continue
    }
    const known = s.method.id ? getMethod(s.method.id) : null
    out.push({ name: s.method.name, path: known && hasMethodPage(known) ? methodPath(known) : '', from: s.startLevel, to: s.endLevel })
  }
  return out
}

/**
 * The planner's own figures for a set of goals, shortest training time first (the planner link uses the same order), or null when the catalog cannot plan
 * all of it: a page with a hole in its numbers is worse than no page. `blocked` gives the method ids a skill's route must not use.
 */
function planRows(goals, blocked = () => undefined) {
  const planned = goals.map((goal) => ({ goal, p: planGoal({ ...resolveGoal(goal, AUTO_FAST, DEFAULT_GP_VALUE), blockedMethodIds: blocked(goal.skill) }) }))
  if (planned.some(({ p }) => !p.complete || p.hours == null)) return null
  planned.sort((a, b) => a.p.hours - b.p.hours)
  const totals = planTotals(planned.map((x) => x.p), HOURS[0])
  const skills = planned.map(({ goal, p }, i) => {
    const from = Math.min(levelAtXp(goal.currentXp), 99)
    const to = Math.min(levelAtXp(goal.targetXp), 99)
    const info = SKILL_INFO.find((s) => s.name === goal.skill)
    const dedicated = info && findGoal(info, goalSlug(from, to))
    return {
      order: i + 1,
      skill: goal.skill,
      from,
      to,
      xp: p.remainingXp,
      hours: p.hours,
      hoursText: formatHours(p.hours),
      netGp: p.netGp,
      gpText: p.netGp == null ? 'No GP data' : p.netGp === 0 ? 'Break-even' : formatGp(p.netGp),
      calcPath: dedicated ? `/calculators/${info.slug}/${dedicated.slug}` : `/calculators/${SKILL_SLUG[goal.skill]}`,
      methods: methodsOf(p.segments),
    }
  })
  return { skills, totals, goals: planned.map((x) => x.goal) }
}

/** How many days the training takes at each pace. */
export const paceDays = (totalHours, paces = PACE_HOURS) => paces.map((h) => ({ hoursPerDay: h, days: days(totalHours, h) }))

/**
 * The planner address for a plan. Without a player it is the same format Share makes, so it opens as a plan to adopt and recalculates once a username is
 * entered; with one it carries the name and their own stats.
 */
export function planHref(goals, { hoursPerDay = HOURS[0], username = '', iron = false } = {}) {
  const params = encodePlan({ username, hoursPerDay, goals, iron })
  if (!username) params.set('from', 'share')
  return `/planner/new?${planQuery(params)}`
}

/** Everything one plan page shows for a brand new account, or null when the plan does not apply to one. */
export function buildPlanGuide(def) {
  const plan = recommendedPlans(null, 'main', { keepHitpoints: true }).find((p) => p.id === def.planId)
  if (!plan || !plan.goals.length) return null
  const built = planRows(plan.goals)
  if (!built) return null
  const { skills, totals, goals } = built

  const longest = skills.reduce((a, b) => (b.hours > a.hours ? b : a))
  const first = skills[0]
  const gpPhrase = totals.netGp == null ? 'has no reliable gp figure' : Math.abs(totals.netGp) < 1000 ? 'is roughly break-even' : totals.netGp > 0 ? `makes about ${money(totals.netGp)}` : `costs about ${money(totals.netGp)}`
  const hoursText = formatHours(totals.totalHours)
  const label = def.name
  const title = def.title || `${def.h1} | TickGains`
  const description = `${label} in OSRS: ${formatNum(totals.totalXp)} XP and about ${hoursText} of training, roughly ${days(totals.totalHours, HOURS[0])} days at ${HOURS[0]} hours a day. Skill-by-skill plan, ready for the planner.`

  const faq = [
    { q: `How long does it take to ${def.q} in OSRS?`, a: `Starting from a new account, the fastest routes add up to about ${hoursText} of play. That is roughly ${days(totals.totalHours, HOURS[0])} days at ${HOURS[0]} hours a day, or ${days(totals.totalHours, HOURS[1])} days at ${HOURS[1]} hours a day. Gear, quests you already have and how closely you follow each method all change this.` },
    { q: `How much XP does it take to ${def.q}?`, a: `${formatNum(totals.totalXp)} XP across ${skills.length} skills, counting from level 1 (level 10 in Hitpoints). Enter your own username in the planner and it counts only what you still need.` },
    { q: `Which skill takes the longest?`, a: `${longest.skill}, at about ${longest.hoursText} on the fastest route from level ${longest.from} to ${longest.to}. ${first.skill} is the quickest win and comes first in the plan.` },
    { q: `How much does it cost to ${def.q}?`, a: `Training everything on the fastest routes ${gpPhrase} in total, an estimate from typical prices and rates, net of supplies and loot. The cheapest routes change that a lot, and the planner can compare them.` },
  ]

  return {
    slug: def.slug,
    name: def.name,
    path: guidePath(def.slug),
    planId: def.planId,
    h1: def.h1,
    title,
    description,
    lead: `${formatNum(totals.totalXp)} XP and about ${hoursText} of training separate a new account from this goal on the fastest routes. Here is every skill in the order to train it, and the plan ready to open in the planner.`,
    summary: `The ${label.toLowerCase()} plan needs ${formatNum(totals.totalXp)} XP and about ${hoursText} on the fastest routes, roughly ${days(totals.totalHours, HOURS[0])} days at ${HOURS[0]} hours a day.`,
    totalXp: totals.totalXp,
    totalHours: totals.totalHours,
    hoursText,
    daysAt: HOURS.map((h) => ({ hoursPerDay: h, days: days(totals.totalHours, h) })),
    netGp: totals.netGp,
    gpText: totals.netGp == null ? 'No GP data' : formatGp(totals.netGp),
    pace: paceDays(totals.totalHours),
    skillCount: skills.length,
    skills,
    faq,
    goals,
    plannerHref: planHref(goals),
    short: def.short,
  }
}

/**
 * The same plan worked out from a player's own stats: what is left, how far along they are, and the skills already there. Methods they have said they
 * cannot use are left out of the route. Returns null when the catalog cannot plan all of it.
 */
export function buildPlayerPlan(def, base, { skills: stats, confirmations = {} }) {
  const levels = Object.fromEntries(skillStates(stats).map((x) => [x.skill, x.level]))
  const totalLevel = Object.values(levels).reduce((a, b) => a + b, 0)
  const plan = recommendedPlans(stats, 'main', { keepHitpoints: true }).find((p) => p.id === def.planId)
  const built = plan?.goals.length ? planRows(plan.goals, (skill) => blockedMethodIds(methodsForSkill(skill), { levels, confirmations })) : null
  if (plan?.goals.length && !built) return null
  const xp = built?.totals.totalXp ?? 0
  const hours = built?.totals.totalHours ?? 0
  const left = new Set((built?.skills || []).map((s) => s.skill))
  return {
    done: !built,
    totalLevel,
    totalXp: xp,
    totalHours: hours,
    hoursText: formatHours(hours),
    netGp: built ? built.totals.netGp : 0,
    gpText: !built ? '' : built.totals.netGp == null ? 'No GP data' : formatGp(built.totals.netGp),
    // How much of the XP between a new account and this goal is already behind them.
    percent: !built ? 100 : Math.min(99, Math.max(0, Math.floor((1 - xp / base.totalXp) * 100))),
    skills: built?.skills || [],
    finished: base.skills.filter((s) => !left.has(s.skill) && levels[s.skill] >= s.to).map((s) => s.skill),
    pace: paceDays(hours),
    goals: built?.goals || [],
  }
}

/** Every plan page the site serves, for the build to write out and the sitemap to list. */
export function allPlanGuides() {
  return GUIDE_DEFS.map(buildPlanGuide).filter(Boolean)
}
