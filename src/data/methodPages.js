// Training method pages: /methods (every skill), /methods/woodcutting (that skill's methods) and /methods/woodcutting/teak-trees (one
// method: its XP and GP an hour, the levels it covers, how long it takes and what else to train with). Everything comes from the
// planner's own method catalog and rate rules, so the pages cannot drift from what the planner shows. The build also runs this module
// (see vite.config.js) to give the server crawler-readable HTML and structured data for every page.
import { TRAINING_METHODS } from '@/data/trainingMethods'
import { SKILL_INFO } from '@/data/skillInfo'
import { ladderSteps, rateLabel, hoursForXp, shortRate } from '@/utils/methodRates'
import { encodePlan, planQuery, formatGp, formatHours, formatNum } from '@/utils/planner'
import { xpAtLevel } from '@/utils/xpLevels'

export const METHODS_PATH = '/methods'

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
const gpText = (m) => (m.gpPerHour == null ? 'No GP data' : m.gpPerHour === 0 ? 'Break-even' : `${formatGp(m.gpPerHour)}/h`)
const rangeText = (m) => rateLabel(m)

const card = (m) => ({ name: m.name, path: methodPath(m), skill: m.skill, levels: levelsText(m), rateText: rangeText(m), gpText: gpText(m), xpPerHour: m.xpPerHour })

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
  const title = `${m.name}: OSRS ${m.skill} XP/hr & GP | TickGains`
  const profit = m.gpPerHour == null ? 'There is no reliable gp figure for it.' : m.gpPerHour === 0 ? 'It about breaks even on gp.' : m.gpPerHour > 0 ? `It makes about ${formatGp(m.gpPerHour).replace(/^\+/, '')} an hour.` : `It costs about ${formatGp(m.gpPerHour).replace(/^-/, '')} an hour.`
  const description = `${m.name} for OSRS ${m.skill} ${levelsText(m).includes('+') ? `from level ${m.minLevel}` : `at levels ${levelsText(m)}`}: about ${rate} XP an hour, ${gpText(m) === 'No GP data' ? 'no gp figure' : gpText(m)}, ${m.intensity.toLowerCase()} effort. Hours to train it.`
  const needs = m.requirements ? `It needs ${m.requirements}.` : 'It has no quest or item requirements in the planner.'
  const faq = [
    { q: `How much XP an hour does ${m.name} give?`, a: `${rate === formatNum(avg) ? `About ${rate} XP an hour.` : `${rate} XP an hour, rising with your level, and about ${shortRate(avg)} on average across its levels.`} These are community estimates for a typical set-up, not a promise: your gear, stats and attention change them.` },
    { q: `What level do I need for ${m.name}?`, a: `${m.skill} level ${m.minLevel}${m.maxLevel == null ? ' and up' : `, and it stays worth using until about level ${m.maxLevel}`}. ${needs}` },
    { q: `Is ${m.name} profitable?`, a: `${profit} Gp figures are estimates, net of supplies and loot at typical Grand Exchange prices, and move with the market.` },
  ]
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
  const order = SKILL_INFO.map((i) => i.slug)
  return [...bySkill.values()]
    .map((h) => ({ ...h, methods: h.methods.sort((a, b) => a.minLevel - b.minLevel) }))
    .sort((a, b) => (order.indexOf(a.slug) + 1 || 99) - (order.indexOf(b.slug) + 1 || 99))
}
