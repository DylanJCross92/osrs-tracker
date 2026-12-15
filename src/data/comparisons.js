// Method comparison pages such as /vs/motherlode-mine-vs-crashed-stars: two training methods (or two groups of them) side by side, with a verdict
// worked out level by level from the planner's own rates, gp and requirements, so the page cannot drift from what the planner shows. A hand-written
// note (data/comparisonDefs.js) says when to pick which. The build also runs this module (see vite.config.js) to give the server crawler-readable
// HTML and structured data for every page; nothing here reads a player, live prices or the browser, so it runs the same at build time.
import { getMethod } from '@/data/trainingMethods'
import { rateAt, shortRate, hoursForXp } from '@/utils/methodRates'
import { gpPerHourAt } from '@/utils/methodPricing'
import { EFFORTS, coversLevel, gpLabel, lastLevel } from '@/utils/trainingGuide'
import { methodAvailability } from '@/utils/requirements'
import { formatHours, formatNum } from '@/utils/planner'
import { xpAtLevel } from '@/utils/xpLevels'
import { methodPath, skillSlug, hasMethodPage, RATE_NOTE } from '@/data/methodPages'
import { locationsFor } from '@/data/methodLocations'
import { SKILL_INFO } from '@/data/skillInfo'
import { COMPARISON_DEFS, VS_PATH, comparisonDef, comparisonPath, comparisonsForMethod } from '@/data/comparisonDefs'

export { COMPARISON_DEFS, VS_PATH, comparisonDef, comparisonPath, comparisonsForMethod }

/** Within this share of each other, two rates count as level: a few percent either way is inside the rates' own error. */
const TIE = 0.05
/** The levels the table and the time rows are cut at. */
const KEY_LEVELS = [10, 20, 30, 40, 50, 60, 70, 80, 90]

const methodsOf = (side) => side.ids.map((id) => getMethod(id)).filter(Boolean)
/** A side's best method at a level (the fastest XP of those that cover it), or null when none does. */
function bestAt(methods, level, usable = () => true) {
  const open = methods.filter((m) => coversLevel(m, level) && usable(m))
  return open.sort((a, b) => rateAt(b, level) - rateAt(a, level))[0] || null
}
const effortRange = (methods) => {
  const efforts = [...new Set(methods.map((m) => m.intensity))].sort((x, y) => EFFORTS.indexOf(x) - EFFORTS.indexOf(y))
  return efforts.length > 1 ? `${efforts[0]} to ${efforts[efforts.length - 1]}` : efforts[0]
}
const lowest = (methods) => Math.min(...methods.map((m) => m.minLevel))
const highest = (methods) => Math.max(...methods.map(lastLevel))

/** Which side is ahead on a pair of numbers: 'a', 'b', 'tie', or null when either is missing. Higher is better. */
export function leader(a, b) {
  if (a == null || b == null || Number.isNaN(a) || Number.isNaN(b)) return null
  const top = Math.max(Math.abs(a), Math.abs(b))
  if (top === 0 || Math.abs(a - b) <= top * TIE) return 'tie'
  return a > b ? 'a' : 'b'
}

/** The same winner over consecutive levels, as runs: [{ from, to, who }]. Levels where it cannot be told are skipped. */
function runsOf(levels, whoAt) {
  const runs = []
  for (const level of levels) {
    const who = whoAt(level)
    if (!who) continue
    const last = runs[runs.length - 1]
    if (last && last.who === who && last.to === level - 1) last.to = level
    else runs.push({ from: level, to: level, who })
  }
  return runs
}

/** The runs in words, with no verb to agree with a name: "On XP an hour, the faster method is Motherlode Mine at levels 41 to 99." */
function sayRuns(runs, name, what, best = 'faster') {
  if (!runs.length) return ''
  if (runs.length === 1) {
    const r = runs[0]
    return r.who === 'tie' ? `The two are about level on ${what} at every level both cover (${r.from} to ${r.to}).` : `On ${what}, the ${best} method is ${name[r.who]} at every level both cover (${r.from} to ${r.to}).`
  }
  const parts = runs.slice(0, 4).map((r) => `${r.who === 'tie' ? 'about level' : name[r.who]} at ${r.from === r.to ? `level ${r.from}` : `levels ${r.from} to ${r.to}`}`)
  return `On ${what}, the ${best} method changes with level: ${parts.join('; ')}.`
}

const effortWord = (e) => e.replace(/\b(\w+)\b/g, (w) => (w === 'AFK' ? w : w.toLowerCase()))

/** The hours to go from one level to another with a side alone, taking its best usable method at every level; null if a level has none. */
export function hoursForSide(methods, fromLevel, toLevel, { fromXp = null, usable = () => true } = {}) {
  let hours = 0
  for (let level = fromLevel; level < toLevel; level++) {
    const m = bestAt(methods, level, usable)
    if (!m) return null
    const start = fromXp != null && level === fromLevel ? Math.max(fromXp, xpAtLevel(level)) : xpAtLevel(level)
    const h = hoursForXp(m, start, xpAtLevel(level + 1))
    if (h == null) return null
    hours += h
  }
  return hours
}

const methodRow = (m) => ({
  id: m.id,
  name: m.name,
  path: hasMethodPage(m) ? methodPath(m) : '',
  levels: m.maxLevel == null ? `${m.minLevel}+` : `${m.minLevel} to ${m.maxLevel}`,
  rateText: shortRate(m.xpPerHour),
  gpText: gpLabel(m.gpPerHour),
  effort: m.intensity,
  requirements: m.requirements || '',
})

function sideSummary(side, methods) {
  const places = [...new Set(methods.flatMap((m) => locationsFor(m).map((p) => p.name)))].slice(0, 4)
  const reqs = [...new Set(methods.flatMap((m) => String(m.requirements || '').split(/;\s*|,\s*/)).map((r) => r.trim()).filter(Boolean))]
  return { name: side.name, ids: side.ids, methods: methods.map(methodRow), from: lowest(methods), to: highest(methods), effort: effortRange(methods), requirements: reqs, places }
}

/** Everything one comparison page shows, or null when a method in it is missing from the catalog. */
export function buildComparison(def) {
  const sideA = methodsOf(def.a)
  const sideB = methodsOf(def.b)
  if (!sideA.length || sideA.length !== def.a.ids.length || !sideB.length || sideB.length !== def.b.ids.length) return null
  const name = { a: def.a.name, b: def.b.name }
  const skill = def.skill
  const info = SKILL_INFO.find((i) => i.name === skill)

  // The levels both sides cover: where a choice between them exists.
  const lo = Math.max(lowest(sideA), lowest(sideB))
  const hi = Math.min(highest(sideA), highest(sideB))
  const both = []
  for (let l = lo; l <= hi; l++) if (bestAt(sideA, l) && bestAt(sideB, l)) both.push(l)
  if (!both.length) return null

  const at = (side, level) => {
    const m = bestAt(side, level)
    return m ? { method: m, rate: rateAt(m, level), gp: gpPerHourAt(m, level) } : null
  }
  const xpRuns = runsOf(both, (l) => leader(at(sideA, l).rate, at(sideB, l).rate))
  const gpRuns = runsOf(both, (l) => leader(at(sideA, l).gp, at(sideB, l).gp))

  // The table: the levels where a method opens or the rate steps are what a reader looks for, so cut at the key levels.
  const points = [...new Set([lo, ...KEY_LEVELS.filter((l) => l > lo && l < hi), hi >= 99 ? 99 : hi])].sort((x, y) => x - y)
  const bands = points.map((level) => {
    const a = at(sideA, level)
    const b = at(sideB, level)
    const cell = (x) => (x ? { name: x.method.name, rateText: shortRate(x.rate), gpText: gpLabel(x.gp) } : null)
    return { level, a: cell(a), b: cell(b), xp: a && b ? leader(a.rate, b.rate) : null, gp: a && b ? leader(a.gp, b.gp) : null }
  })

  // The whole curve, one point per level both sides cover, for the chart and the level slider.
  const curve = both.map((level) => {
    const a = at(sideA, level)
    const b = at(sideB, level)
    const point = (x) => ({ rate: Math.round(x.rate), gp: x.gp, name: x.method.name, effort: x.method.intensity })
    return { level, a: point(a), b: point(b) }
  })

  // Hours to train between the key levels with each side alone.
  const cuts = [...new Set([lo, ...KEY_LEVELS.filter((l) => l > lo && l < hi), hi >= 99 ? 99 : hi])].sort((x, y) => x - y)
  const spans = []
  for (let i = 0; i < cuts.length - 1; i++) spans.push([cuts[i], cuts[i + 1]])
  if (spans.length > 1) spans.push([cuts[0], cuts[cuts.length - 1]])
  const time = spans
    .map(([from, to]) => {
      const a = hoursForSide(sideA, from, to)
      const b = hoursForSide(sideB, from, to)
      // 'a' when side a needs fewer hours, 'b' when side b does; 'tie' when level; null when one cannot do the whole stretch.
      const quicker = a != null && b != null ? leader(b, a) : null
      return { from, to, xp: xpAtLevel(to) - xpAtLevel(from), a: a == null ? null : formatHours(a), b: b == null ? null : formatHours(b), aHours: a, bHours: b, faster: quicker }
    })
    .filter((r) => r.a || r.b)
  const total = time[time.length - 1]

  // The verdict, in words, from the runs.
  const xpLine = sayRuns(xpRuns, name, 'XP an hour')
  const gpKnown = gpRuns.length > 0
  const gpLine = gpKnown ? sayRuns(gpRuns, name, 'gp (earning more or costing less)', 'better') : `There is no gp figure for ${sideA.some((m) => m.gpPerHour == null) ? name.a : name.b}, so the two cannot be compared on gp.`
  const effA = effortRange(sideA)
  const effB = effortRange(sideB)
  const effortLine = effA === effB ? `Effort: ${effortWord(effA)} for both.` : `Effort: ${effortWord(effA)} for ${name.a}, ${effortWord(effB)} for ${name.b}.`
  const openLine = lowest(sideA) === lowest(sideB) ? `Both open at ${skill} level ${lowest(sideA)}.` : `They open at ${skill} level ${lowest(sideA)} for ${name.a} and ${lowest(sideB)} for ${name.b}.`
  const verdict = [xpLine, gpLine, effortLine, openLine].filter(Boolean)

  // One sentence for the top of the page and the search result: who is faster overall, and what the other offers.
  const avg = (side) => both.reduce((s, l) => s + at(side, l).rate, 0) / both.length
  const faster = leader(avg(sideA), avg(sideB))
  const effortScore = (side) => side.reduce((t, m) => t + EFFORTS.indexOf(m.intensity), 0) / side.length
  const lessWork = effortScore(sideA) === effortScore(sideB) ? null : effortScore(sideA) < effortScore(sideB) ? 'a' : 'b'
  const headline =
    faster === 'tie'
      ? `${skill} XP an hour is about the same for ${name.a} and ${name.b} across levels ${lo} to ${hi}; they differ in effort and gp.`
      : `Across levels ${lo} to ${hi}, the faster ${skill} method is ${name[faster]}${lessWork && lessWork !== faster ? ` and the lower-effort one is ${name[lessWork]}` : ''}.`

  // Who comes out ahead overall on each count, for the badges at the top of the page.
  const gpAll = both.every((l) => at(sideA, l).gp != null && at(sideB, l).gp != null)
  const avgGp = (side) => both.reduce((t, l) => t + at(side, l).gp, 0) / both.length
  const winners = { xp: faster, gp: gpAll ? leader(avgGp(sideA), avgGp(sideB)) : null, effort: lessWork || 'tie' }

  const sentence = (s) => s.replace(/\.$/, '')
  const title = [`${name.a} vs ${name.b}: OSRS ${skill} Compared | TickGains`, `${name.a} vs ${name.b} in OSRS | TickGains`].find((t) => t.length <= 62) || `${name.a} vs ${name.b} | TickGains`
  const description = [
    `${name.a} vs ${name.b} for OSRS ${skill}: XP an hour, gp, effort and requirements at every level, and which is faster for your account.`,
    `${name.a} vs ${name.b} in OSRS ${skill}: XP, gp, effort and requirements by level.`,
  ].find((d) => d.length <= 160)

  const faq = [
    { q: `Which is better for ${skill} XP, ${name.a} or ${name.b}?`, a: `${xpLine} These are community rates for a typical set-up, so a few percent either way is not a real difference.` },
    { q: `Which is better for gp, ${name.a} or ${name.b}?`, a: gpKnown ? `${gpLine} Gp comes from the Grand Exchange prices of what each uses and makes, so it moves with the market.` : gpLine },
    { q: `Which is less effort, ${name.a} or ${name.b}?`, a: effortLine },
    { q: `What do I need for ${name.a} and ${name.b}?`, a: `${openLine} ${[...sideA.map((m) => m.requirements && `${m.name}: ${m.requirements}`), ...sideB.map((m) => m.requirements && `${m.name}: ${m.requirements}`)].filter(Boolean).join('. ') || 'Neither has a quest or item requirement.'}${[...sideA, ...sideB].some((m) => m.requirements) ? '.' : ''}` },
  ]
  if (total) faq.push({ q: `How long does each take from level ${total.from} to ${total.to}?`, a: `${total.a ? `${name.a} alone: about ${total.a}` : `${name.a}: not available over all of these levels`}; ${total.b ? `${name.b} alone: about ${total.b}` : `${name.b}: not available over all of these levels`}. That is ${formatNum(total.xp)} XP.` })

  return {
    slug: def.slug,
    path: comparisonPath(def.slug),
    skill,
    skillSlug: skillSlug(skill),
    hasCalc: Boolean(info),
    name: `${name.a} vs ${name.b}`,
    names: name,
    h1: `${name.a} vs ${name.b}: OSRS ${skill} Compared`,
    title,
    description,
    lead: `${headline} Here is how they compare at every level, what each needs, and which suits your own account.`,
    summary: sentence(headline) + '.',
    headline,
    note: def.note,
    sides: [sideSummary(def.a, sideA), sideSummary(def.b, sideB)],
    from: lo,
    to: hi,
    verdict,
    winners,
    curve,
    bands,
    time,
    faq,
    rateNote: RATE_NOTE,
    links: [...sideA, ...sideB].filter(hasMethodPage).map((m) => ({ text: m.name, href: methodPath(m) })),
  }
}

/** The comparison for a player's own account: what each side lets them do from their current level, and how long to a goal level with it. */
export function buildPlayerComparison(def, { levels = {}, xp = {}, confirmations = {}, goal = 99 }) {
  const sideA = methodsOf(def.a)
  const sideB = methodsOf(def.b)
  const level = levels[def.skill]
  if (!Number.isFinite(level)) return null
  const ctx = { levels, confirmations }
  // Usable unless something is confirmed missing; a level in this skill is not a gap, the climb itself trains it.
  const usable = (m) => methodAvailability(m, ctx).unmet.every((i) => i.req.kind === 'skill' && i.req.skill === def.skill)
  const target = Math.max(Math.min(goal, 99), level + 1)
  const side = (methods, name) => {
    const now = bestAt(methods, level, usable)
    const next = methods.filter((m) => m.minLevel > level).sort((x, y) => x.minLevel - y.minLevel)[0] || null
    const hours = level >= 99 ? 0 : hoursForSide(methods, level, target, { fromXp: xp[def.skill], usable })
    return {
      name,
      now: now ? { name: now.name, rateText: shortRate(rateAt(now, level)), gpText: gpLabel(gpPerHourAt(now, level)) } : null,
      opensAt: !now && next ? next.minLevel : null,
      blocked: !now && !next ? methods.some((m) => !usable(m)) : false,
      hours,
      hoursText: hours == null ? '' : formatHours(hours),
    }
  }
  const a = side(sideA, def.a.name)
  const b = side(sideB, def.b.name)
  const better = a.hours != null && b.hours != null ? leader(b.hours, a.hours) : null
  return { level, target, a, b, better: better === 'tie' ? 'tie' : better }
}

/** Every comparison page the site serves, for the build to write out and the sitemap to list. */
export function allComparisons() {
  return COMPARISON_DEFS.map(buildComparison).filter(Boolean)
}
