// Ranking pages such as /rankings/fastest-99s: every skill compared on one question (hours to 99, gp to 99, what a whole account needs).
// Each figure is the Account Planner's own sum from a new account, the same ones the plan guides use, so these pages cannot drift from
// the planner. Every page is plain data: titled tables of rows, so the page, the crawler version and the tests all read the same thing.
// The build also runs this module (see vite.config.js) to give the server crawler-readable HTML and structured data for every page.
import { AUTO_FAST, AUTO_CHEAP, AUTO_PROFIT, DEFAULT_GP_VALUE, MAX_XP, formatGp, formatHours, formatNum, planGoal } from '@/utils/planner'
import { resolveGoal } from '@/utils/plannerTools'
import { recommendedPlans } from '@/utils/recommendedPlans'
import { xpAtLevel } from '@/utils/xpLevels'
import { SKILL_INFO } from '@/data/skillInfo'
import { GUIDE_DEFS, buildPlanGuide, guidePath, methodsOf, PLANS_PATH } from '@/data/planGuides'

export const RANKINGS_PATH = '/rankings'
const PER_DAY = 2
const SKILL_SLUG = Object.fromEntries(SKILL_INFO.map((i) => [i.name, i.slug]))
const days = (hours) => Math.max(Math.ceil(hours / PER_DAY), 1).toLocaleString('en-US')
const money = (gp) => formatGp(Math.abs(gp)).replace(/^[+-]/, '')
const gpWords = (gp) => (gp == null ? 'No GP data' : Math.abs(gp) < 1000 ? 'Break-even' : gp > 0 ? `Makes ${money(gp)}` : `Costs ${money(gp)}`)
const gpSentence = (gp) => (gp == null ? 'has no reliable gp figure' : Math.abs(gp) < 1000 ? 'is roughly break-even' : gp > 0 ? `makes about ${money(gp)}` : `costs about ${money(gp)}`)

export const RANKING_DEFS = [
  { slug: 'fastest-99s', name: 'Fastest 99s', short: 'Every skill ranked by hours from level 1 to 99.' },
  { slug: 'cheapest-99s', name: 'Cheapest 99s', short: 'What each 99 costs, and which skills pay for themselves.' },
  { slug: 'account-milestones', name: 'Account milestones', short: 'Total level, max cape and XP landmarks, in the order you reach them.' },
]
export const rankingDef = (slug) => RANKING_DEFS.find((r) => r.slug === String(slug || '').toLowerCase()) || null
export const rankingPath = (slug) => `${RANKINGS_PATH}/${slug}`

/** One skill's route from a new account to 99 (Hitpoints from level 10) on one of the planner's strategies, or null when the catalog cannot plan it. */
function skillRows(strategy) {
  const plan = recommendedPlans(null, 'main', { keepHitpoints: true }).find((p) => p.id === 'all-99')
  const rows = []
  for (const goal of plan?.goals || []) {
    // Hitpoints trains alongside combat and has no route of its own to rank.
    if (goal.skill === 'Hitpoints') continue
    const p = planGoal(resolveGoal(goal, strategy, DEFAULT_GP_VALUE))
    if (!p.complete || p.hours == null) continue
    rows.push({ skill: goal.skill, xp: p.remainingXp, hours: p.hours, netGp: p.netGp, methods: methodsOf(p.segments) })
  }
  return rows
}

/** The skill cell: its name linking to its calculator, with the methods the route passes through. */
const skillCell = (r) => ({ text: r.skill, href: `/calculators/${SKILL_SLUG[r.skill]}`, skill: r.skill, links: r.methods.map((m) => ({ text: `${m.name} ${m.from}–${m.to}`, href: m.path })) })
const plain = (text, extra = {}) => ({ text, ...extra })

const byHours = (a, b) => a.hours - b.hours
const byGpDesc = (a, b) => (b.netGp ?? -Infinity) - (a.netGp ?? -Infinity)

/** How a skill's gp is read: green when it earns, red when it costs. */
const gpCell = (gp) => plain(gpWords(gp), { tone: gp == null || Math.abs(gp) < 1000 ? '' : gp > 0 ? 'gain' : 'cost' })

function fastest() {
  const rows = skillRows(AUTO_FAST).sort(byHours)
  if (!rows.length) return null
  const first = rows[0]
  const last = rows[rows.length - 1]
  const maxCape = buildPlanGuide(GUIDE_DEFS.find((g) => g.slug === 'max-cape'))
  const hitpoints = maxCape?.skills.find((x) => x.skill === 'Hitpoints')
  return {
    h1: 'Fastest 99s in OSRS: Every Skill Ranked by Training Time',
    title: 'OSRS Fastest 99s: Every Skill Ranked by Hours | TickGains',
    description: `Which OSRS skill is fastest to 99? Every skill ranked by hours from level 1 on its fastest route: ${first.skill} takes about ${formatHours(first.hours)}, ${last.skill} about ${formatHours(last.hours)}.`,
    lead: `${first.skill} is the fastest skill to 99 in Old School RuneScape, at about ${formatHours(first.hours)} of play on its fastest route, and ${last.skill} is the slowest at about ${formatHours(last.hours)}. Every skill below is ranked on the Account Planner's own numbers.`,
    summary: `Fastest to 99: ${first.skill}, about ${formatHours(first.hours)}. Slowest: ${last.skill}, about ${formatHours(last.hours)}. A max cape, every skill together: about ${maxCape ? formatHours(maxCape.totalHours) : 'a long time'}.`,
    sections: [
      {
        id: 'fastest',
        heading: 'Skills ranked from fastest to slowest 99',
        note: 'From level 1 (Hitpoints is left out: it levels alongside combat). Hours are of play on the fastest route; days assume 2 hours a day.',
        columns: [{ label: '#', cls: 'num' }, { label: 'Skill' }, { label: 'Time to 99', cls: 'num' }, { label: 'At 2 h a day', cls: 'num' }, { label: 'XP', cls: 'num' }, { label: 'Net GP', cls: 'num gp-figure' }],
        rows: rows.map((r, i) => [plain(String(i + 1), { label: '#' }), skillCell(r), plain(formatHours(r.hours), { label: 'Time to 99' }), plain(`${days(r.hours)} days`, { label: 'At 2 h a day' }), plain(formatNum(r.xp), { label: 'XP' }), { ...gpCell(r.netGp), label: 'Net GP' }]),
      },
    ],
    faq: [
      { q: 'What is the fastest skill to get 99 in OSRS?', a: `${first.skill}, at about ${formatHours(first.hours)} from level 1 on its fastest route. ${rows[1].skill} (${formatHours(rows[1].hours)}) and ${rows[2].skill} (${formatHours(rows[2].hours)}) come next.` },
      { q: 'What is the slowest skill to get 99?', a: `${last.skill}, at about ${formatHours(last.hours)} on its fastest route, followed by ${rows[rows.length - 2].skill} at ${formatHours(rows[rows.length - 2].hours)}.` },
      { q: 'How long would it take to get 99 in every skill?', a: maxCape ? `The Account Planner's max cape total is about ${maxCape.hoursText} of play from a new account, roughly ${maxCape.daysAt[0].days} days at ${PER_DAY} hours a day.${hitpoints ? ` That includes ${hitpoints.hoursText} for Hitpoints, which is left out of the table above because in practice it levels alongside combat.` : ''}` : 'It depends on your account: the Account Planner works it out from your stats.' },
      { q: 'Are these exact?', a: 'No. They are community XP rates for a typical set-up, audited against the OSRS Wiki, on a brand new account. Your gear, stats, quests and attention change them; the Account Planner recalculates it all from your own stats.' },
    ],
    links: [{ text: 'Cheapest 99s', href: rankingPath('cheapest-99s') }, { text: 'Account milestones', href: rankingPath('account-milestones') }, { text: 'Max cape calculator', href: guidePath('max-cape') }],
  }
}

function cheapest() {
  const cheap = skillRows(AUTO_CHEAP).sort(byGpDesc)
  const fastByName = new Map(skillRows(AUTO_FAST).map((r) => [r.skill, r]))
  // Profit is judged by gp an hour: that is what the planner's profit route maximises, and it is the fair way to compare skills of very different length.
  const profit = skillRows(AUTO_PROFIT)
    .filter((r) => r.netGp != null && r.hours > 0)
    .map((r) => ({ ...r, perHour: r.netGp / r.hours }))
    .sort((a, b) => b.perHour - a.perHour)
  if (!cheap.length || !profit.length) return null
  const priced = cheap.filter((r) => r.netGp != null)
  const cheapest = priced[0]
  const dearest = priced[priced.length - 1]
  const earning = profit.filter((r) => r.perHour >= 1000)
  const best = profit[0]
  const perHour = (r) => `${money(r.perHour)}/h`
  return {
    h1: 'Cheapest 99s and Most Profitable Skills to Train in OSRS',
    title: 'OSRS Cheapest 99s & Most Profitable Skills | TickGains',
    description: `What each OSRS 99 costs on its cheapest and its fastest route, and which skills earn the most gp an hour: ${best.skill} leads at about ${perHour(best)}.`,
    lead: `Every skill ranked by what reaching 99 costs on its cheapest route, next to what the fast route costs, then by how much gp an hour each skill can earn. Many skills pay you to train them. Gp is net of supplies and loot, from typical Grand Exchange prices.`,
    summary: `Cheapest 99: ${cheapest.skill} (${gpWords(cheapest.netGp)} on its cheapest route). Dearest: ${dearest.skill} (${gpWords(dearest.netGp)}). Best earner per hour: ${best.skill}, about ${perHour(best)}.`,
    sections: [
      {
        id: 'cheapest',
        heading: 'Cheapest 99s: what each skill costs',
        note: 'From level 1. The cheapest route can take much longer than the fastest, so the time is shown for both. Skills with no gp data are listed last.',
        columns: [{ label: '#', cls: 'num' }, { label: 'Skill' }, { label: 'Cheapest route', cls: 'num gp-figure' }, { label: 'Its time', cls: 'num' }, { label: 'Fastest route', cls: 'num gp-figure' }, { label: 'Its time', cls: 'num' }],
        rows: cheap.map((r, i) => {
          const f = fastByName.get(r.skill)
          return [plain(String(i + 1), { label: '#' }), skillCell(r), { ...gpCell(r.netGp), label: 'Cheapest route' }, plain(formatHours(r.hours), { label: 'Its time' }), f ? { ...gpCell(f.netGp), label: 'Fastest route' } : plain('-', { label: 'Fastest route' }), plain(f ? formatHours(f.hours) : '-', { label: 'Its time' })]
        }),
      },
      {
        id: 'profitable',
        heading: 'Most profitable skills to train',
        note: 'Ranked by gp an hour on each skill\'s most profitable route, from level 1. Net GP is for the whole climb to 99.',
        columns: [{ label: '#', cls: 'num' }, { label: 'Skill' }, { label: 'Gp an hour', cls: 'num gp-figure' }, { label: 'Net GP to 99', cls: 'num gp-figure' }, { label: 'Time to 99', cls: 'num' }],
        rows: profit.map((r, i) => [plain(String(i + 1), { label: '#' }), skillCell(r), { ...gpCell(r.perHour), text: r.perHour >= 1000 ? `Makes ${perHour(r)}` : r.perHour <= -1000 ? `Costs ${perHour(r)}` : 'Break-even', label: 'Gp an hour' }, { ...gpCell(r.netGp), label: 'Net GP to 99' }, plain(formatHours(r.hours), { label: 'Time to 99' })]),
      },
    ],
    faq: [
      { q: 'What is the cheapest skill to get 99 in OSRS?', a: `${cheapest.skill} on its cheapest route: over the whole climb from level 1 it ${gpSentence(cheapest.netGp)}, in about ${formatHours(cheapest.hours)}.` },
      { q: 'What is the most expensive 99?', a: `${dearest.skill}, which ${gpSentence(dearest.netGp)} on its cheapest route. Training it faster costs more.` },
      { q: 'Which skills make the most money an hour?', a: earning.length ? `${earning.slice(0, 5).map((r) => `${r.skill} (about ${perHour(r)})`).join(', ')}${earning.length > 5 ? ` and ${earning.length - 5} more` : ''}. ${best.skill} comes first.` : 'None on the planner\'s current routes.' },
      { q: 'How accurate are the gp figures?', a: 'They are estimates from typical Grand Exchange prices and community rates, net of supplies and loot. Prices move every day, so treat them as a guide; the Account Planner recalculates them from live prices.' },
    ],
    links: [{ text: 'Fastest 99s', href: rankingPath('fastest-99s') }, { text: 'Account milestones', href: rankingPath('account-milestones') }, { text: 'Training methods', href: '/methods' }],
  }
}

/** The levels worth knowing, with what share of the way to 99 each one is, by XP. */
const LEVEL_MARKS = [30, 40, 50, 60, 70, 80, 90, 92, 95, 99]
const share = (level) => {
  const pct = (xpAtLevel(level) / xpAtLevel(99)) * 100
  return pct < 1 ? 'Under 1%' : `${Math.round(pct)}%`
}

function milestones() {
  const goals = GUIDE_DEFS.map(buildPlanGuide).filter(Boolean).sort((a, b) => a.totalHours - b.totalHours)
  if (!goals.length) return null
  const max = goals.find((g) => g.slug === 'max-cape')
  const total99 = xpAtLevel(99)
  const halfway = LEVEL_MARKS.find((l) => Math.round((xpAtLevel(l) / total99) * 100) === 50)
  const maxTotal = max ? max.skillCount * 99 : 0
  return {
    h1: 'OSRS Account Milestones: Total Level, Max Cape and XP Landmarks',
    title: 'OSRS Account Milestones: Total Level & XP Goals | TickGains',
    description: `The OSRS milestones in the order you reach them: total level 1,250 to 2,300, all 70s to a max cape${max ? ` (about ${max.hoursText})` : ''}, and the XP for every landmark level.`,
    lead: `How far along is your account? Here are the usual milestones in OSRS, from total level 1,250 to a max cape, with the training time each takes from a new account, plus the XP behind the landmark levels.`,
    summary: `${goals.length} account milestones, from ${goals[0].name} (about ${goals[0].hoursText}) to ${goals[goals.length - 1].name} (about ${goals[goals.length - 1].hoursText}).`,
    sections: [
      {
        id: 'goals',
        heading: 'Account milestones, in the order you reach them',
        note: 'From a new account, on the fastest routes. Each one opens as a plan in the Account Planner.',
        columns: [{ label: 'Milestone' }, { label: 'XP to gain', cls: 'num' }, { label: 'Training time', cls: 'num' }, { label: 'At 2 h a day', cls: 'num' }],
        rows: goals.map((g) => [plain(g.name, { href: g.path, small: g.short, label: 'Milestone' }), plain(formatNum(g.totalXp), { label: 'XP to gain' }), plain(g.hoursText, { label: 'Training time' }), plain(`${g.daysAt[0].days} days`, { label: 'At 2 h a day' })]),
      },
      {
        id: 'levels',
        heading: 'Landmark levels and the XP behind them',
        note: 'XP climbs steeply, so the last few levels are worth far more than the first many: level 99 needs about twice the XP of level 92.',
        columns: [{ label: 'Level' }, { label: 'Total XP', cls: 'num' }, { label: 'Share of 99 XP', cls: 'num' }],
        rows: [
          ...LEVEL_MARKS.map((l) => [plain(`Level ${l}`, { label: 'Level' }), plain(formatNum(xpAtLevel(l)), { label: 'Total XP' }), plain(share(l), { label: 'Share of 99 XP' })]),
          [plain('XP cap', { label: 'Level' }), plain(formatNum(MAX_XP), { label: 'Total XP' }), plain('\u2014', { label: 'Share of 99 XP' })],
        ],
      },
    ],
    faq: [
      { q: 'What total level is a maxed account?', a: `${formatNum(maxTotal)}: every one of the ${max?.skillCount} skills at level 99. A max cape needs exactly that.` },
      { q: 'How long does it take to max an OSRS account?', a: max ? `About ${max.hoursText} of play on the fastest routes from a new account, roughly ${max.daysAt[0].days} days at 2 hours a day. See the max cape calculator for the skill-by-skill order.` : 'It depends on your account.' },
      { q: 'Which level is halfway to 99?', a: halfway ? `Level ${halfway}. It takes ${formatNum(xpAtLevel(halfway))} XP, about half of the ${formatNum(total99)} XP that level 99 needs.` : `Level 99 needs ${formatNum(total99)} XP in total.` },
      { q: 'What is a good total level?', a: `It depends on how far along you want to be. With ${max?.skillCount} skills, total level 1,500 is an average level of about ${Math.round(1500 / max.skillCount)}, 2,000 is about ${Math.round(2000 / max.skillCount)}, and ${formatNum(maxTotal)} is maxed. The milestones above show the time each one takes.` },
    ],
    links: [{ text: 'Fastest 99s', href: rankingPath('fastest-99s') }, { text: 'Cheapest 99s', href: rankingPath('cheapest-99s') }, { text: 'All plan guides', href: PLANS_PATH }],
  }
}

const BUILDERS = { 'fastest-99s': fastest, 'cheapest-99s': cheapest, 'account-milestones': milestones }

/** Everything one ranking page shows, or null when the catalog cannot plan all of it. */
export function buildRanking(def) {
  const built = BUILDERS[def.slug]?.()
  if (!built) return null
  return { slug: def.slug, name: def.name, short: def.short, path: rankingPath(def.slug), plannerHref: '/planner', ...built }
}

/** Every ranking page the site serves, for the build to write out and the sitemap to list. */
export function allRankings() {
  return RANKING_DEFS.map(buildRanking).filter(Boolean)
}
