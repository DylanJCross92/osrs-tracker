// Training method pages: /methods (every skill), /methods/woodcutting (that skill's methods) and /methods/woodcutting/teak-trees (one
// method: its XP and GP an hour, the levels it covers, how long it takes and what else to train with). Everything comes from the
// planner's own method catalog and rate rules, so the pages cannot drift from what the planner shows. The build also runs this module
// (see vite.config.js) to give the server crawler-readable HTML and structured data for every page.
import { TRAINING_METHODS } from '@/data/trainingMethods'
import { SKILL_INFO } from '@/data/skillInfo'
import { ladderSteps, rateLabel, hoursForXp, shortRate } from '@/utils/methodRates'
import { encodePlan, planQuery, formatGp, formatHours, formatNum } from '@/utils/planner'
import { xpAtLevel } from '@/utils/xpLevels'
import { locationsFor } from '@/data/methodLocations'
import { requirementsFor } from '@/data/methodRequirements'
import { comparisonsForMethod } from '@/data/comparisonDefs'
import { fasterLater, pickMethods, prosAndCons, supplyNames, needsNoSupplies, gpLabel, placeConditions } from '@/utils/trainingGuide'

export const METHODS_PATH = '/methods'
/** When the places to train were last checked against the OSRS Wiki (see data/methodLocations.js). */
export const PLACES_CHECKED = '30 November 2026'
/** How the figures on these pages are arrived at, shown on every method page. */
export const RATE_NOTE = "XP rates are community estimates for a typical set-up, audited against the OSRS Wiki's skill training guides; gp figures come from the Wiki's money making guide or Grand Exchange prices. Your gear, stats and attention change both."

const slugOf = (name) => String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const calcSlug = Object.fromEntries(SKILL_INFO.map((i) => [i.name, i.slug]))
export const skillSlug = (skill) => calcSlug[skill] || slugOf(skill)

// Hitpoints methods are only the third of the XP that comes with fighting, the same as the combat page they copy: no page of their own.
const isByProduct = (m) => /^(Comes with the fighting|A third of)/.test(m.description || '')
const pageMethods = () => TRAINING_METHODS.filter((m) => !isByProduct(m))
/** Whether a method has a page of its own at methodPath(). */
export const hasMethodPage = (m) => !isByProduct(m)

export const methodPath = (m) => `${METHODS_PATH}/${skillSlug(m.skill)}/${m.id}`
const lastLevel = (m) => (m.maxLevel == null ? 99 : Math.min(m.maxLevel, 99))
const levelsText = (m) => (m.maxLevel == null ? `${m.minLevel}+` : `${m.minLevel} to ${m.maxLevel}`)
export const gpText = (m) => (m.gpPerHour == null ? 'No GP data' : m.gpPerHour === 0 ? 'Break-even' : `${formatGp(m.gpPerHour)}/h`)
const rangeText = (m) => rateLabel(m)

const card = (m) => ({ name: m.name, path: methodPath(m), skill: m.skill, levels: levelsText(m), rateText: rangeText(m), gpText: gpText(m), xpPerHour: m.xpPerHour })

const sameSkill = (m) => pageMethods().filter((o) => o.skill === m.skill)

/** Where to train, what it uses, what overtakes it and what is for and against it: everything read from the site's own data. */
export function methodGuide(m) {
  const others = sameSkill(m)
  const places = locationsFor(m)
  return {
    places,
    supplies: supplyNames(m),
    needs: requirementsFor(m).filter((r) => r.kind !== 'note').map((r) => r.label),
    faster: fasterLater(m, others).map((f) => ({ level: f.level, name: f.method.name, path: methodPath(f.method), rateText: shortRate(f.rate), needs: f.method.requirements || '' })),
    placeNeeds: placeConditions(m),
    ...prosAndCons(m, others),
    placesChecked: places.length ? PLACES_CHECKED : '',
  }
}

/** Hours for a whole method's levels, split into a few stretches so the page shows more than one number. */
function timeRows(m) {
  const from = m.minLevel
  const to = lastLevel(m)
  if (to <= from) return []
  const cuts = [from]
  for (let l = Math.ceil((from + 1) / 10) * 10; l < to; l += 10) cuts.push(l)
  cuts.push(to)
  const rows = []
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i]
    const b = cuts[i + 1]
    const xp = xpAtLevel(b) - xpAtLevel(a)
    const hours = hoursForXp(m, xpAtLevel(a), xpAtLevel(b))
    if (xp > 0 && Number.isFinite(hours)) rows.push({ from: a, to: b, xp, hours, hoursText: formatHours(hours) })
  }
  return rows.slice(0, 8)
}

/** The planner opened on this method for the levels it covers. */
function planParams(m) {
  const params = encodePlan({ hoursPerDay: 2, goals: [{ skill: m.skill, currentXp: xpAtLevel(m.minLevel), targetXp: xpAtLevel(lastLevel(m)), methodId: m.id, quests: [], overrides: [] }] })
  params.set('from', 'method-page')
  return params
}

/** What the search result's title says. "OSRS [Method] Guide" first, since that is how people search; what the page tells them follows
 *  (profit when it makes gp, cost when it spends, plain rates when there is no gp figure), shortened until it fits a result. */
function searchTitle(m) {
  const tail = m.gpPerHour == null ? 'XP per Hour' : m.gpPerHour > 0 ? 'XP per Hour & Profit' : 'XP per Hour & GP Cost'
  // A method that trains several skills at once (a crab for Attack, Strength and Defence) needs the skill in it to tell its pages apart.
  const shared = pageMethods().some((o) => o.name === m.name && o.skill !== m.skill)
  const head = shared ? `OSRS ${m.skill}: ${m.name} Guide` : `OSRS ${m.name} Guide`
  for (const t of [`${head} \u2013 ${tail} | TickGains`, `${head} \u2013 XP per Hour | TickGains`, `${head} | TickGains`]) if (t.length <= 62) return t
  return `${head} | TickGains`
}

/** The result's description: what the method is, its figures, and what else the page does (compare, requirements, hours). */
function searchDescription(m, rate) {
  const where = levelsText(m).includes('+') ? `from level ${m.minLevel}` : `at levels ${levelsText(m)}`
  const gp = m.gpPerHour == null ? 'no gp figure' : m.gpPerHour > 0 ? `${gpText(m).replace(/^\+/, '')} profit` : m.gpPerHour === 0 ? 'about break-even' : `${gpText(m).replace(/^-/, '')} cost`
  const lead = `${m.name} in OSRS ${m.skill} ${where}: about ${rate} XP an hour, ${gp}, ${m.intensity === 'AFK' ? 'AFK' : m.intensity.toLowerCase()} effort.`
  for (const tail of [' Compare methods, check requirements and work out the hours to train.', ' Compare methods and work out the hours.', ''])
    if ((lead + tail).length <= 160) return lead + tail
  return lead
}

export function buildMethodPage(m) {
  const info = SKILL_INFO.find((i) => i.name === m.skill)
  const sSlug = skillSlug(m.skill)
  const path = methodPath(m)
  const rate = rangeText(m)
  const avg = Math.round(m.xpPerHour)
  const rows = timeRows(m)
  const total = rows.reduce((t, r) => ({ xp: t.xp + r.xp, hours: t.hours + r.hours }), { xp: 0, hours: 0 })
  const ladder = ladderSteps(m, 8).map((s) => ({ level: s.level, rate: s.rate }))
  const alternatives = pageMethods()
    .filter((o) => o.skill === m.skill && o.id !== m.id && o.minLevel <= lastLevel(m) && (o.maxLevel == null || o.maxLevel >= m.minLevel))
    .sort((a, b) => b.xpPerHour - a.xpPerHour)
    .slice(0, 6)
    .map(card)
  const title = searchTitle(m)
  const profit = m.gpPerHour == null ? 'There is no reliable gp figure for it.' : m.gpPerHour === 0 ? 'It about breaks even on gp.' : m.gpPerHour > 0 ? `It makes about ${formatGp(m.gpPerHour).replace(/^\+/, '')} an hour.` : `It costs about ${formatGp(m.gpPerHour).replace(/^-/, '')} an hour.`
  const description = searchDescription(m, rate)
  const conditions = placeConditions(m)
  const needs = `${m.requirements ? `It needs ${m.requirements}.` : 'The method itself has no quest or item requirement.'}${conditions.length ? ` Some places have their own: ${conditions.join('; ')}.` : ''}`
  const faq = [
    { q: `How much XP an hour does ${m.name} give?`, a: `${rate === formatNum(avg) ? `About ${rate} XP an hour.` : `${rate} XP an hour, rising with your level, and about ${shortRate(avg)} on average across its levels.`} These are community estimates for a typical set-up, not a promise: your gear, stats and attention change them.` },
    { q: `What level do I need for ${m.name}?`, a: `${m.skill} level ${m.minLevel}${m.maxLevel == null ? ' and up' : `, and it stays worth using until about level ${m.maxLevel}`}. ${needs}` },
    { q: `Is ${m.name} profitable?`, a: `${profit} Gp figures are estimates, net of supplies and loot at typical Grand Exchange prices, and move with the market.` },
  ]
  const guide = methodGuide(m)
  if (guide.places.length) faq.splice(2, 0, { q: `Where can I train ${m.skill} with ${m.name}?`, a: `${guide.places.map((p) => (p.note ? `${p.name} (${p.note})` : p.name)).join('; ')}.` })
  if (total.hours > 0) faq.push({ q: `How long does ${m.name} take?`, a: `Training ${m.skill} from level ${rows[0].from} to ${rows[rows.length - 1].to} with this method alone is ${formatNum(total.xp)} XP, about ${formatHours(total.hours)} of play.` })
  return {
    path,
    id: m.id,
    skill: m.skill,
    skillSlug: sSlug,
    hasCalc: Boolean(info),
    name: m.name,
    title,
    description,
    h1: `${m.name}: OSRS ${m.skill} Training Method`,
    lead: `${m.description} It covers ${m.skill} levels ${levelsText(m)}.`,
    rateText: rate,
    avgRate: avg,
    gpText: gpText(m),
    intensity: m.intensity,
    requirements: m.requirements || '',
    levels: levelsText(m),
    minLevel: m.minLevel,
    maxLevel: m.maxLevel,
    ladder,
    rows,
    totalXp: total.xp,
    totalHoursText: total.hours > 0 ? formatHours(total.hours) : '',
    alternatives,
    faq,
    compare: comparisonsForMethod(m.id),
    ...guide,
    plannerHref: rows.length ? `/planner/new?${planQuery(planParams(m))}` : '',
  }
}

/** Every page the server needs to answer for, in one list (skill hubs are built from it). */
export function allMethodPages() {
  const seen = new Set()
  const out = []
  for (const m of pageMethods()) {
    const key = `${skillSlug(m.skill)}/${m.id}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(buildMethodPage(m))
  }
  return out
}

/** The skills that have method pages, with their methods in level order. */
export function methodHubs(pages = allMethodPages()) {
  const bySkill = new Map()
  for (const p of pages) {
    if (!bySkill.has(p.skillSlug)) bySkill.set(p.skillSlug, { skill: p.skill, slug: p.skillSlug, path: `${METHODS_PATH}/${p.skillSlug}`, hasCalc: p.hasCalc, methods: [] })
    bySkill.get(p.skillSlug).methods.push({ name: p.name, path: p.path, levels: p.levels, minLevel: p.minLevel, rateText: p.rateText, gpText: p.gpText, intensity: p.intensity })
  }
  // The three picks at the top of a skill's page, each at the best point of that method's own levels.
  for (const h of bySkill.values()) h.picks = skillPicks(h.skill)
  const order = SKILL_INFO.map((i) => i.slug)
  return [...bySkill.values()]
    .map((h) => ({ ...h, methods: h.methods.sort((a, b) => a.minLevel - b.minLevel) }))
    .sort((a, b) => (order.indexOf(a.slug) + 1 || 99) - (order.indexOf(b.slug) + 1 || 99))
}

const pageMethodsFor = (skill) => pageMethods().filter((m) => m.skill === skill)

/** A skill's fastest, low effort and profitable methods, as the page and the crawler version state them. */
export function skillPicks(skill) {
  return pickMethods(pageMethodsFor(skill)).map((p) => ({
    kind: p.kind,
    label: p.label,
    name: p.method.name,
    path: methodPath(p.method),
    value: p.kind === 'profit' ? gpLabel(p.gp) : `Up to ${shortRate(p.rate)} XP/h`,
    levels: levelsText(p.method),
    needs: p.method.requirements || '',
  }))
}

/** The hand-picked lists on /methods: the same few questions asked of every skill. Each is real content of its own, listed on the one page. */
export function methodCollections() {
  const skills = [...new Set(pageMethods().map((m) => m.skill))]
  const best = (list) => list.slice().sort((a, b) => b.xpPerHour - a.xpPerHour)[0]
  const row = (m, value) => ({ skill: m.skill, name: m.name, path: methodPath(m), value })
  const perSkill = (keep) => skills.map((skill) => best(pageMethodsFor(skill).filter(keep))).filter(Boolean).map((m) => row(m, `${shortRate(m.xpPerHour)} XP/h`))
  return [
    { id: 'afk', label: 'AFK methods', note: 'The quickest method in each skill that needs very little attention.', rows: perSkill((m) => m.intensity === 'AFK') },
    { id: 'fastest', label: 'Fastest XP', note: 'The highest average XP an hour in each skill, whatever it costs or asks for.', rows: perSkill(() => true) },
    {
      id: 'money',
      label: 'Money makers',
      note: 'The twelve training methods that make the most gp an hour.',
      rows: pageMethods().filter((m) => m.gpPerHour > 0).sort((a, b) => b.gpPerHour - a.gpPerHour).slice(0, 12).map((m) => row(m, gpLabel(m.gpPerHour))),
    },
    { id: 'ironman', label: 'Ironman: nothing to gather', note: 'The quickest method in each skill that needs no supplies first, so an ironman can start straight away. Combat is left out.', rows: perSkill(needsNoSupplies) },
  ]
}

