// New year's resolutions for an OSRS account: pick a few goals (max cape, quest cape, a skill to 99...), say how many hours a week you play, and see
// whether each fits in the year and when it would be done. The hours are the planner's own (its fastest routes from the player's real XP), so the answer
// is the one the planner gives; this file only adds the calendar. Pure functions (no storage, no network), so they are tested and the page stays thin.
import { recommendedPlans, skillStates, withoutCoveredHitpoints } from '@/utils/recommendedPlans'
import { planIdleDays } from '@/utils/farmingRuns'
import { AUTO_AFK, AUTO_BALANCED, AUTO_CHEAP, AUTO_FAST, DEFAULT_GP_VALUE, GLOBAL_STRATEGY, MAX_XP, formatHours, isAuto, levelAtXp, planGoal, xpAtLevel } from '@/utils/planner'
import { resolveGoal } from '@/utils/plannerTools'
import { QUEST_CAPE, questMinutes } from '@/data/quests'
import { SKILL_NAMES, formatXp } from '@/utils/osrsSkills'
import { resolutionYear } from '@/utils/resolutionYear'
import { ITEM_GOALS, itemGoalById } from '@/data/itemGoals'
import { chanceByNow, difficultyOf, killsForChance, rateText, unitOf } from '@/utils/itemGoals'

const WEEK = 7 * 86_400_000
export const DEFAULT_HOURS_PER_WEEK = 10
export const MIN_HOURS_PER_WEEK = 1
/** The most that can be typed: every hour in a week. The slider only goes as far as SLIDER_MAX_HOURS, where nearly everyone is. */
export const MAX_HOURS_PER_WEEK = 168
export const SLIDER_MAX_HOURS = 60

/** The one-tap resolutions. `plan` is the id of the planner's own recommended plan that it is. */
export const PRESETS = [
  { id: 'max-cape', plan: 'all-99', title: 'Max cape', blurb: 'Every skill to 99', cape: 'Max' },
  { id: 'quest-cape', quests: true, title: 'Quest cape', blurb: 'Finish every quest', cape: 'Quest point' },
  { id: 'combat-99', plan: 'combat-99', title: 'Combat maxed', blurb: 'All the combat skills to 99', badge: '99' },
  { id: 'all-90', plan: 'all-90', title: 'Every skill to 90', blurb: 'The big step before maxing', badge: '90' },
  { id: 'all-80', plan: 'all-80', title: 'Every skill to 80', blurb: 'A solid account all round', badge: '80' },
  { id: 'total-2000', plan: 'total-2000', title: '2,000 total level', blurb: 'The cheapest levels first', badge: '2K' },
  { id: 'total-2200', plan: 'total-2200', title: '2,200 total level', blurb: 'Nearly maxed', badge: '2.2K' },
]
const PRESET_BY_ID = new Map(PRESETS.map((p) => [p.id, p]))

// A goal in one skill: "skill:Slayer" is 99 in it, "goal:Mining:13034431" is any level or XP the person chose (the id carries the XP to reach).
const MAX_VIRTUAL = 126
export const skillResolutionId = (skill) => `skill:${skill}`
export const goalResolutionId = (skill, xp) => `goal:${skill}:${Math.round(xp)}`

// An item to get this year (the same items as the item goals page): "item:twisted-bow", or "item:twisted-bow:10" with the raids or kills a week the person
// expects to do. The ones that are a chance each kill get a chance of having it by the end of the year; the capes that are earned by beating a challenge
// are shown with how hard they are, since nothing is rolled.
export const DEFAULT_KILLS_PER_WEEK = 10
export const MAX_KILLS_PER_WEEK = 1000
export const itemResolutionId = (itemId, perWeek) => `item:${itemId}${perWeek ? `:${Math.round(perWeek)}` : ''}`
const isRollable = (i) => i.kind === 'completion' || Number(i.rate) > 1
/** The items that can be a resolution: the ones with a drop rate, and the challenge capes. */
export const resolutionItems = () => ITEM_GOALS.filter(isRollable)
/** { item, perWeek, explicit } for an item id, or null. `explicit` is true when the id carries its own kills a week. */
export function itemOfResolution(id) {
  const m = /^item:([a-z0-9-]+)(?::(\d{1,4}))?$/.exec(String(id || ''))
  const item = m ? itemGoalById(m[1]) : null
  if (!item || !isRollable(item)) return null
  const n = m[2] ? Number(m[2]) : 0
  return { item, perWeek: n >= 1 ? Math.min(n, MAX_KILLS_PER_WEEK) : DEFAULT_KILLS_PER_WEEK, explicit: n >= 1 }
}

// A goal in one skill can carry a date to hit it by: "skill:Slayer@2027-06-01", "goal:Mining:13034431@2027-06-01" (the local calendar day, YYYY-MM-DD).
const DATE_ID = /^(\d{4})-(\d{2})-(\d{2})$/
/** The end of that day (local time) for a "YYYY-MM-DD" text, or null when it is not a real date. */
export function deadlineDate(text) {
  const m = DATE_ID.exec(String(text || ''))
  if (!m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const date = new Date(y, mo - 1, d, 23, 59, 59)
  return date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d && y >= 2000 && y <= 2100 ? date : null
}
/** { base, date } for an id: the id without its date, and the "YYYY-MM-DD" text (or '' when it has none or the date is not real). */
export function splitDeadline(id) {
  const text = String(id || '')
  const at = text.indexOf('@')
  if (at < 0) return { base: text, date: '' }
  const date = text.slice(at + 1)
  return { base: text.slice(0, at), date: deadlineDate(date) ? date : '' }
}
/** The id with a date on it (or without one when `date` is empty). Only a goal in one skill can have a date. */
export const withDeadline = (id, date) => {
  const { base } = splitDeadline(id)
  return date && deadlineDate(date) && (base.startsWith('skill:') || base.startsWith('goal:')) ? `${base}@${date}` : base
}
/** { skill, xp } for a one-skill id (99, or the person's own target), or null for any other id or a target out of range. */
export function targetOfResolution(id) {
  const text = splitDeadline(id).base
  if (text.startsWith('skill:')) {
    const skill = text.slice(6)
    return SKILL_NAMES.includes(skill) ? { skill, xp: xpAtLevel(99) } : null
  }
  const m = /^goal:([A-Za-z]+):(\d{1,9})$/.exec(text)
  const xp = m ? Number(m[2]) : 0
  return m && SKILL_NAMES.includes(m[1]) && xp > xpAtLevel(2) && xp <= MAX_XP ? { skill: m[1], xp } : null
}
export const skillOfResolution = (id) => targetOfResolution(id)?.skill ?? null

/** A skill has one goal at a time: of several goals for the same skill (99 Mining and 92 Mining), the first stays and the rest are dropped. */
export function onePerSkill(ids) {
  const seen = new Set()
  return ids.filter((id) => {
    const skill = skillOfResolution(id)
    if (!skill) return true
    if (seen.has(skill)) return false
    seen.add(skill)
    return true
  })
}

const compactNumber = (text) => {
  const m = /^(\d+(?:\.\d+)?)([kmb])?$/.exec(String(text ?? '').toLowerCase().replace(/[\s,_]/g, ''))
  return m ? Number(m[1]) * ({ k: 1e3, m: 1e6, b: 1e9 }[m[2]] || 1) : NaN
}

/**
 * The resolution for what someone typed in the "your own goal" form: a level ("90") or an XP amount ("13m", "13,034,431") in a skill.
 * Returns { id } or { error } (the words to show). 99 in a skill is the same resolution as "99 Slayer", so it is not added twice.
 */
export function goalFromInput(skill, unit, text) {
  if (!SKILL_NAMES.includes(skill)) return { error: 'Pick a skill.' }
  const n = compactNumber(text)
  if (unit === 'level') {
    if (!Number.isInteger(n) || n < 2 || n > MAX_VIRTUAL) return { error: `Enter a level from 2 to ${MAX_VIRTUAL}.` }
    return { id: n === 99 ? skillResolutionId(skill) : goalResolutionId(skill, xpAtLevel(n)) }
  }
  const xp = Math.round(n)
  if (!(xp > xpAtLevel(2)) || xp > MAX_XP) return { error: `Enter an XP amount from ${xpAtLevel(2) + 1} to ${MAX_XP.toLocaleString('en-US')}.` }
  return { id: xp === xpAtLevel(99) ? skillResolutionId(skill) : goalResolutionId(skill, xp) }
}

export { resolutionYear }

/** The days the year gives: it starts on 1 January (or today, once it has begun) and ends on 31 December. */
export function yearSpan(year, now = new Date()) {
  const start = new Date(year, 0, 1)
  const end = new Date(year, 11, 31, 23, 59, 59)
  const from = now > start ? now : start
  return { year, start: from, end, weeks: Math.max((end.getTime() - from.getTime()) / WEEK, 0) }
}

const goalsFrom = (id, states, skills) => {
  const t = targetOfResolution(id)
  if (t) {
    const s = states.find((x) => x.skill === t.skill)
    return s && s.xp < t.xp ? [{ skill: t.skill, currentXp: s.xp, targetXp: t.xp, methodId: 'global', customXpPerHour: 0, quests: [] }] : []
  }
  const preset = PRESET_BY_ID.get(id)
  if (!preset?.plan) return []
  return recommendedPlans(skills).find((p) => p.id === preset.plan)?.goals || []
}

/** How the person wants to train: the planner's own ways of picking methods, with the word each has in a link. */
export const STRATEGIES = [
  { id: AUTO_FAST, token: 'fast', label: 'Fastest', hint: 'The quickest way to each goal' },
  { id: AUTO_CHEAP, token: 'cheap', label: 'Cheapest', hint: 'Spend as little gp as possible, which can take longer' },
  { id: AUTO_BALANCED, token: 'balanced', label: 'Balanced', hint: 'A mix of time and cost' },
  { id: AUTO_AFK, token: 'afk', label: 'Low effort', hint: 'Less focused play, which can take longer' },
]
const STRATEGY_IDS = new Set(STRATEGIES.map((s) => s.id))
export const cleanStrategy = (id) => (STRATEGY_IDS.has(id) ? id : AUTO_FAST)
/** A goal planned the way the person chose: goals that follow the plan's style (or the default one) take it, goals with a method of their own keep it. */
const planned = (g, strategy) => planGoal(resolveGoal({ ...g, methodId: g.methodId === GLOBAL_STRATEGY || isAuto(g.methodId) ? GLOBAL_STRATEGY : g.methodId }, strategy, DEFAULT_GP_VALUE))

const hoursOf = (goals, strategy = AUTO_FAST) =>
  goals.reduce((sum, g) => {
    const h = planned(g, strategy).hours
    return sum + (Number.isFinite(h) ? h : 0)
  }, 0)

/**
 * Days on the calendar that goals take at `hoursPerWeek`: the hours of play they need, or the longer wait for crops to grow when that is what holds them up.
 * Farming by runs only takes minutes of play but a crop takes days to grow, and other skills carry on meanwhile, so it is the longest of the goals, each one
 * its own hours of play plus the days it waits (the same rule the planner uses for its finish date).
 */
function calendarDays(goals, hoursPerWeek, strategy = AUTO_FAST) {
  const perDay = hoursPerWeek / 7
  return goals.reduce((most, g) => {
    const plan = planned(g, strategy)
    const h = Number.isFinite(plan.hours) ? plan.hours : 0
    return Math.max(most, h / perDay + planIdleDays(plan, perDay))
  }, 0)
}

/** Goals for several resolutions at once, each skill once at its highest target, so what two of them share is not counted twice. */
export function mergeGoals(lists) {
  const by = new Map()
  for (const g of lists.flat()) if (!by.has(g.skill) || by.get(g.skill).targetXp < g.targetXp) by.set(g.skill, g)
  return withoutCoveredHitpoints([...by.values()])
}

/** Hours of questing for the quest cape (nothing for the quests already done), from the quest data. */
const questHours = (done) => questMinutes([QUEST_CAPE], done instanceof Set ? done : new Set(done || [])) / 60

const isQuestRow = (i) => i.id === 'quest-cape'
/** Hours of work in a set of resolutions: each skill once at its highest target, and the quest cape's quests once. */
function trainingHours(list, done, strategy = AUTO_FAST) {
  const quests = list.some(isQuestRow)
  return hoursOf(mergeGoals(list.filter((i) => !isQuestRow(i)).map((i) => i.goals)), strategy) + (quests ? questMinutes([QUEST_CAPE], done) / 60 : 0)
}

/** A resolution's title and blurb, for any id (null when it is not one we know). */
export function describeResolution(id) {
  const t = targetOfResolution(id)
  if (t) {
    const level = levelAtXp(t.xp, true)
    const isLevel = xpAtLevel(level) === t.xp
    const base = splitDeadline(id).base
    const own = !base.startsWith('skill:')
    const date = splitDeadline(id).date
    const by = date ? `, by ${shortDate(deadlineDate(date))}` : ''
    return { id, title: isLevel ? `${level} ${t.skill}` : `${t.skill} to ${formatXp(t.xp)} XP`, blurb: `${own ? 'Your own goal' : `${t.skill} all the way up`}${by}`, skill: t.skill, own, date }
  }
  const ir = itemOfResolution(id)
  if (ir) {
    const completion = ir.item.kind === 'completion'
    return { id, title: (ir.item.label || ir.item.name).replace(/ \((uncharged|empty)\)$/, ''), blurb: completion ? difficultyOf(ir.item).label : `${rateText(ir.item.rate, ir.item.approx)} per ${unitOf(ir.item)}`, kind: 'item', item: ir.item, own: true }
  }
  const p = PRESET_BY_ID.get(id)
  return p ? { id, title: p.title, blurb: p.blurb, cape: p.cape || null } : null
}

// What an item resolution comes to: for a drop, the chance of having had it by the end of the year at the weeks left and the kills a week; for a challenge cape, how hard it is.
function itemRow(id, { item, perWeek }, span) {
  const base = { ...describeResolution(id), goals: [], hours: 0, done: false, finish: null, deadline: null, perWeek: null }
  if (item.kind === 'completion') return { ...base, fits: true, killsPerWeek: null, chance: null }
  const rate = Number(item.rate)
  const kills = perWeek * span.weeks
  const chance = chanceByNow(rate, kills)
  const k50 = killsForChance(rate, 0.5)
  const k90 = killsForChance(rate, 0.9)
  return { ...base, killsPerWeek: perWeek, kills: Math.round(kills), chance, k50, k90, weeksFor90: k90 / perWeek, fits: chance >= 0.5 }
}
/** "62%", with "under 1%" and "over 99%" at the ends, so a chance is never shown as a sure thing or an impossibility. */
export const chanceText = (chance) => (chance < 0.01 ? 'Under 1%' : chance > 0.99 ? 'Over 99%' : `${Math.round(chance * 100)}%`)
const plural = (n, word) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`
const waitText = (weeks) => (weeks > 104 ? `about ${Math.round(weeks / 52)} years` : `about ${plural(Math.ceil(weeks), 'week')}`)

const dateAfter = (from, hours, hoursPerWeek) => new Date(from.getTime() + (hours / Math.max(hoursPerWeek, 0.1)) * WEEK)

/**
 * What each chosen resolution takes and whether it fits in the year, and the same for all of them together (a skill that two of them share is counted once).
 * `skills` is the hiscores skills object ({ Mining: { xp }, ... }); `doneQuests` the ids of finished quests; `hoursPerWeek` how much the person plays.
 * Returns { year, span, hoursPerWeek, items: [{ id, title, blurb, hours, done, finish, fits, perWeek }], together: { hours, finish, fits, perWeek, count } }.
 * `perWeek` is the hours a week it needs to be finished by 31 December; `finish` is the date at the chosen pace.
 */
export function planResolutions(ids, { skills = null, doneQuests = null, hoursPerWeek = DEFAULT_HOURS_PER_WEEK, now = new Date(), ordered = false, strategy = AUTO_FAST } = {}) {
  const year = resolutionYear(now)
  const span = yearSpan(year, now)
  const states = skillStates(skills)
  const doneSet = doneQuests instanceof Set ? doneQuests : new Set(doneQuests || [])
  const strat = cleanStrategy(strategy)
  const hpw = Math.min(Math.max(Number(hoursPerWeek) || DEFAULT_HOURS_PER_WEEK, MIN_HOURS_PER_WEEK), MAX_HOURS_PER_WEEK)
  const known = [...new Set(ids)].filter((id) => describeResolution(id))
  // `days` is how long the goals wait on the calendar (crops growing), which can be longer than the hours of play they need.
  const timed = (hours, days = 0) => ({
    hours,
    finish: hours > 0 ? new Date(span.start.getTime() + Math.max((hours / hpw) * WEEK, days * 86_400_000)) : null,
    perWeek: span.weeks > 0 ? hours / span.weeks : null,
  })
  const items = known.map((id) => {
    const ir = itemOfResolution(id)
    if (ir) return itemRow(id, ir, span)
    const goals = PRESET_BY_ID.get(id)?.quests ? [] : goalsFrom(id, states, skills)
    const hours = PRESET_BY_ID.get(id)?.quests ? questHours(doneQuests) : hoursOf(goals, strat)
    const done = hours <= 0 && !goals.length
    const days = hours > 0 ? calendarDays(goals, hpw, strat) : 0
    const t = timed(hours, days)
    // Days it waits on the calendar when that, and not the hours of play, is what holds it up (crops growing).
    const waitDays = days > (hours / hpw) * 7 + 0.5 ? Math.ceil(days) : 0
    // A goal with a date to hit is judged against that day (a date that is not in the future is ignored).
    const day = deadlineDate(splitDeadline(id).date)
    const deadline = day && day > span.start ? day : null
    const weeksToDeadline = deadline ? (deadline.getTime() - span.start.getTime()) / WEEK : null
    const fitsBy = deadline ? deadline : span.end
    return {
      ...describeResolution(id),
      goals,
      hours,
      done,
      waitDays,
      finish: t.finish,
      deadline,
      perWeek: deadline ? hours / weeksToDeadline : t.perWeek,
      fits: done || (t.finish != null && t.finish <= fitsBy),
    }
  })
  const open = items.filter((i) => !i.done && i.kind !== 'item')
  const hoursOfItems = (list) => trainingHours(list, doneSet, strat)
  const togetherHours = hoursOfItems(open)
  const t = timed(togetherHours, togetherHours > 0 ? calendarDays(mergeGoals(open.map((i) => i.goals)), hpw, strat) : 0)
  // With dates: do the ones due first, then the rest. Each date needs everything due by it to be finished by it, so the pace it takes is the largest of those.
  const dated = open.filter((i) => i.deadline).sort((a, b) => a.deadline - b.deadline)
  let datedNeed = 0
  dated.forEach((item, k) => {
    const weeks = (item.deadline.getTime() - span.start.getTime()) / WEEK
    datedNeed = Math.max(datedNeed, hoursOfItems(dated.slice(0, k + 1)) / weeks)
  })
  const yearNeed = t.perWeek
  const needed = dated.length ? Math.max(datedNeed, yearNeed ?? 0) : yearNeed
  return {
    year,
    span,
    hoursPerWeek: hpw,
    strategy: strat,
    // true when the person chose the order to do them in (the order of `ids`), instead of the quickest first
    ordered: !!ordered,
    doneQuests: doneSet,
    items,
    together: {
      hours: togetherHours,
      finish: t.finish,
      perWeek: needed,
      hasDates: dated.length > 0,
      fits: togetherHours <= 0 || (t.finish != null && t.finish <= span.end && (!dated.length || hpw + 1e-9 >= datedNeed)),
      count: open.length,
    },
  }
}

/**
 * The year as a schedule: the goals done one after another, each starting where the last one ended, at the hours a week chosen. The ones with a date come
 * first, soonest date first, then the rest quickest first (so wins come early). What two goals share is trained once, so a later goal only counts the hours
 * the earlier ones did not already cover, and all of the bars end where "all of them together" ends.
 * `playedBy` is when the hours of play are done (where the next goal starts); `finish` is later for a goal that waits on crops.
 * Returns { segments: [{ id, title, skill, cape, start, playedBy, finish, hours, left, width, over, mark, deadline, late, tone }], rolling: [the item goals, chased all year],
 * done: [already finished], finish, over }. `left`, `width` and `mark` are fractions of the year (1 January to 31 December).
 */
export function scheduleResolutions(result) {
  const { span, hoursPerWeek: hpw } = result
  const yearStart = new Date(span.year, 0, 1).getTime()
  const total = span.end.getTime() - yearStart
  const frac = (d) => Math.min(Math.max((d.getTime() - yearStart) / total, 0), 1)
  const training = result.items.filter((i) => !i.done && i.kind !== 'item')
  const order = result.ordered ? training : [...training].sort((a, b) => (a.deadline ? 0 : 1) - (b.deadline ? 0 : 1) || (a.deadline && b.deadline ? a.deadline - b.deadline : a.hours - b.hours))
  const hoursOfList = (list) => trainingHours(list, result.doneQuests, result.strategy)
  let before = 0
  const segments = order.map((item, k) => {
    const upTo = hoursOfList(order.slice(0, k + 1))
    const start = dateAfter(span.start, before, hpw)
    // A goal that waits on crops is done when they have grown, however early its hours of play are finished.
    const playedBy = dateAfter(span.start, upTo, hpw)
    const finish = new Date(Math.max(playedBy.getTime(), item.finish ? item.finish.getTime() : 0))
    const hours = Math.max(upTo - before, 0)
    before = upTo
    const left = frac(start)
    const late = item.deadline ? finish > item.deadline : false
    const over = finish > span.end
    return {
      id: item.id,
      item,
      title: item.title,
      skill: item.skill || null,
      cape: item.cape || null,
      start,
      playedBy,
      finish,
      hours,
      left,
      width: Math.max(Math.min(frac(finish) - left, 1 - left), 0.006),
      over,
      deadline: item.deadline || null,
      mark: item.deadline && item.deadline <= span.end ? frac(item.deadline) : null,
      late,
      tone: late || over ? 'short' : 'fits',
    }
  })
  return {
    segments,
    rolling: result.items.filter((i) => i.kind === 'item'),
    done: result.items.filter((i) => i.done),
    finish: segments.length ? new Date(Math.max(...segments.map((s) => s.finish.getTime()))) : null,
    over: segments.some((s) => s.over),
  }
}

/**
 * Where an item's bar sits on a lane that is the whole year (1 January to 31 December): { left, width, over } as fractions of the lane, or null for a goal
 * that is done. The bar runs from when training starts to when it would finish at the chosen pace; `over` is true when that is past the year's end, and the
 * bar then stops at the edge.
 */
export function timelineBar(item, span) {
  if (item.done || !item.finish) return null
  const yearStart = new Date(span.year, 0, 1).getTime()
  const total = span.end.getTime() - yearStart
  const left = Math.min(Math.max((span.start.getTime() - yearStart) / total, 0), 1)
  const frac = Math.max((item.finish.getTime() - span.start.getTime()) / total, 0.01)
  // `mark`: where the date to hit it by falls on the lane (a flag), when the goal has one inside the year.
  const mark = item.deadline && item.deadline <= span.end ? Math.min(Math.max((item.deadline.getTime() - yearStart) / total, 0), 1) : null
  return { left, width: Math.min(frac, 1 - left), over: item.finish > span.end, mark }
}

const shortDate = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const monthYear = (d) => d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
const dayMonth = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

/** "about 21 h a week", rounded up so the figure is one that really finishes in time. */
export const perWeekText = (perWeek) => (perWeek == null ? '' : perWeek < 10 ? `${Math.ceil(perWeek * 2) / 2} h a week` : `${Math.ceil(perWeek)} h a week`)

/**
 * What to say about one result (an item or the "together" row): { tone: 'done' | 'fits' | 'short', headline, detail }.
 * The headline is the date at the chosen pace; the detail says what it would take to finish in the year when it does not fit.
 */
export function verdict(row, year, hoursPerWeek) {
  if (row.kind === 'item') {
    if (row.chance == null) return { tone: 'goal', headline: difficultyOf(row.item).label || 'A challenge', detail: difficultyOf(row.item).hint || 'Earned by beating it, so nothing is rolled.' }
    const unit = unitOf(row.item)
    return {
      tone: row.fits ? 'fits' : 'short',
      headline: `${chanceText(row.chance)} chance in ${year}`,
      detail: `At ${plural(row.killsPerWeek, unit)} a week that is about ${plural(row.kills, unit)}. Even odds take ${plural(row.k50, unit)}, and a 90% chance takes ${plural(row.k90, unit)}, ${waitText(row.weeksFor90)} at that pace.`,
    }
  }
  if (row.done) return { tone: 'done', headline: 'Already done', detail: 'Nothing left to train for this one.' }
  if (row.waitDays) {
    // Crops take days to grow whatever is played, so the date goes by the calendar.
    const grow = `Crops take about ${plural(row.waitDays, 'day')} to grow, and only ${formatHours(row.hours)} of that is you farming.`
    return { tone: row.fits ? 'fits' : 'short', headline: `Done by ${monthYear(row.finish)}`, detail: row.fits ? grow : `${grow} That runs past ${row.deadline ? dayMonth(row.deadline) : year}, and playing more cannot speed it up.` }
  }
  if (row.deadline) {
    const by = dayMonth(row.deadline)
    return row.fits
      ? { tone: 'fits', headline: `Done by ${monthYear(row.finish)}`, detail: `At ${hoursPerWeek} h a week, ${formatHours(row.hours)} of training lands before your ${by} date.` }
      : { tone: 'short', headline: `Done by ${monthYear(row.finish)}`, detail: `At ${hoursPerWeek} h a week this lands after your ${by} date. To hit it you would need ${perWeekText(row.perWeek)}.` }
  }
  if (row.fits) {
    return { tone: 'fits', headline: `Done by ${monthYear(row.finish)}`, detail: `At ${hoursPerWeek} h a week, ${formatHours(row.hours)} of training fits in ${year}.` }
  }
  return {
    tone: 'short',
    headline: `Done by ${monthYear(row.finish)}`,
    detail: `At ${hoursPerWeek} h a week this runs past ${year}. To finish by 31 December you would need ${perWeekText(row.perWeek)}.`,
  }
}

/** The line that goes first on the card and in a post: what the set of resolutions comes to. */
export function headline(result) {
  const { together, items, year } = result
  const open = items.filter((i) => !i.done && i.kind !== 'item')
  const drops = items.filter((i) => i.kind === 'item')
  if (!items.length) return `My ${year} OSRS resolutions`
  if (!open.length && drops.length) {
    const rolled = drops.filter((i) => i.chance != null)
    if (drops.length === 1) return rolled.length ? `${drops[0].title}: ${chanceText(rolled[0].chance)} chance in ${year}` : `${drops[0].title}: a challenge for ${year}`
    const expected = Math.round(rolled.reduce((n, i) => n + i.chance, 0) * 10) / 10
    return rolled.length > 1 ? `${drops.length} item goals, about ${expected} of them expected in ${year}` : `${drops.length} item goals for ${year}`
  }
  if (!open.length) return `My ${year} OSRS resolutions: all done already`
  if (together.fits) return open.length === 1 ? `${open[0].title} by ${monthYear(together.finish)}` : `${open.length} resolutions, all done by ${monthYear(together.finish)}`
  if (together.hasDates) return open.length === 1 ? `${open[0].title} needs ${perWeekText(together.perWeek)} to hit ${shortDate(open[0].deadline)}` : `${open.length} resolutions need ${perWeekText(together.perWeek)} to hit your dates`
  return open.length === 1 ? `${open[0].title} needs ${perWeekText(together.perWeek)} to finish in ${year}` : `${open.length} resolutions need ${perWeekText(together.perWeek)} to finish in ${year}`
}

/** The picture's content: everything it says, as plain text, so it can be tested and the drawing code only paints it. */
/** The line on the picture: how many resolutions and that they fit, without saying which month they land in. */
function pictureHeadline(result) {
  const { together, items, year } = result
  const open = items.filter((i) => !i.done && i.kind !== 'item')
  if (open.length && together.fits) return open.length === 1 ? `${open[0].title} fits in ${year}` : `${open.length} resolutions, all fit in ${year}`
  return headline(result)
}

/** The goal as a climb: "61 → 99 Mining", or "61 → 50M XP Mining". Goals that are not one skill keep their name. */
function climbTitle(i) {
  if (!i.skill || i.done || i.goals?.length !== 1) return i.title
  const from = levelAtXp(i.goals[0].currentXp)
  const toXp = i.title.match(/^(.+) to (.+ XP)$/)
  return toXp ? `${from} → ${toXp[2]} ${toXp[1]}` : `${from} → ${i.title}`
}

export function cardModel(result, { name = '' } = {}) {
  const { year, hoursPerWeek, items, together } = result
  const who = String(name || '').trim()
  // The dates are the year's schedule (one goal after another, and crops growing), the same ones the timeline shows, not each goal on its own from 1 January.
  const schedule = scheduleResolutions(result)
  const segmentOf = new Map(schedule.segments.map((s) => [s.id, s]))
  const order = [...schedule.segments.map((s) => s.item), ...schedule.rolling, ...schedule.done]
  const inOrder = [...order, ...items.filter((i) => !order.includes(i))]
  return {
    title: who ? `${who}'s ${year} OSRS resolutions` : `My ${year} OSRS resolutions`,
    year,
    owner: who ? `${who}'s` : 'My',
    headline: headline(result),
    // What the picture says: no estimated dates, since those are guesses that change with how much you play.
    pictureHeadline: pictureHeadline(result),
    pace: `${hoursPerWeek} h a week`,
    rows: inOrder.map((i) => {
      const v = verdict(i, year, hoursPerWeek)
      if (i.kind === 'item') return { id: i.id, title: i.title, sub: i.blurb, hours: '', when: i.chance == null ? v.headline : `${chanceText(i.chance)} in ${year}`, tone: v.tone, skill: null, cape: null, item: { name: i.item.name, icon: i.item.icon || null }, meter: i.chance, bar: null, heading: i.title, tag: i.chance == null ? v.headline : `${chanceText(i.chance)} in ${year}` }
      const seg = segmentOf.get(i.id)
      const finish = seg?.finish || i.finish
      const tone = i.done ? 'done' : seg ? seg.tone : v.tone
      const when = i.done ? 'Already done' : tone !== 'short' ? `By ${monthYear(finish)}` : seg?.late ? `By ${monthYear(finish)} (after ${shortDate(i.deadline)})` : `By ${monthYear(finish)} (past ${year})`
      return { id: i.id, sub: i.done ? 'Nothing left to train' : `${formatHours(i.hours)} of training`, title: i.title, hours: i.done ? 'Done' : formatHours(i.hours), when, tone, skill: i.skill || null, cape: i.cape || null, bar: timelineBar({ ...i, finish }, result.span), tag: i.done ? 'Done' : formatHours(i.hours), from: i.skill && !i.done && i.goals?.length === 1 ? levelAtXp(i.goals[0].currentXp) : null, heading: climbTitle(i) }
    }),
    together: items.filter((i) => !i.done && i.kind !== 'item').length > 1 ? { hours: formatHours(together.hours), tag: together.fits ? `Fits in ${year}` : `Past ${year}`, when: together.finish ? `By ${dayMonth(together.finish)}` : '', tone: together.fits ? 'fits' : 'short', bar: timelineBar({ ...together, done: false }, result.span) } : null,
  }
}

// --- the link ---------------------------------------------------------------------------------------------------------------

const skillToken = (skill) => `s-${skill.toLowerCase()}`
// A date rides on the end of a goal's token as ".20270601" (a day, written YYYYMMDD).
const tokenId = (token) => {
  const [word, day] = String(token || '').toLowerCase().split('.')
  const date = /^\d{8}$/.test(day || '') ? `${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6)}` : ''
  if (PRESET_BY_ID.has(word) && day === undefined) return word
  // an item: "i_twisted-bow", or "i_twisted-bow_10" with the kills a week
  const im = day === undefined ? /^i_([a-z0-9-]+?)(?:_(\d{1,4}))?$/.exec(word) : null
  if (im) {
    const id = itemResolutionId(im[1], im[2] ? Number(im[2]) : 0)
    return itemOfResolution(id) ? id : null
  }
  const skill = word.startsWith('s-') ? SKILL_NAMES.find((s) => s.toLowerCase() === word.slice(2)) : null
  if (skill) return withDeadline(skillResolutionId(skill), date)
  const g = /^g-([a-z]+)-(\d{1,9})$/.exec(word)
  const own = g ? SKILL_NAMES.find((s) => s.toLowerCase() === g[1]) : null
  return own && targetOfResolution(goalResolutionId(own, Number(g[2]))) ? withDeadline(goalResolutionId(own, Number(g[2])), date) : null
}
const tokenOf = (id) => {
  const ir = itemOfResolution(id)
  if (ir) return `i_${ir.item.id}${ir.explicit ? `_${ir.perWeek}` : ''}`
  const t = targetOfResolution(id)
  if (!t) return id
  const { base, date } = splitDeadline(id)
  return `${base.startsWith('skill:') ? skillToken(t.skill) : `g-${t.skill.toLowerCase()}-${t.xp}`}${date ? `.${date.replaceAll('-', '')}` : ''}`
}

/** The query that carries a set of resolutions: ?u=name&r=max-cape,s-slayer&h=15. Nothing else is in it. */
export function resolutionQuery({ name = '', ids = [], hoursPerWeek = DEFAULT_HOURS_PER_WEEK, ordered = false, strategy = AUTO_FAST } = {}) {
  const q = {}
  if (name) q.u = name
  const tokens = ids.map(tokenOf).filter((t) => tokenId(t))
  if (tokens.length) q.r = tokens.join(',')
  if (Number(hoursPerWeek) && Number(hoursPerWeek) !== DEFAULT_HOURS_PER_WEEK) q.h = String(Math.round(Number(hoursPerWeek)))
  if (ordered) q.o = '1'
  const way = STRATEGIES.find((s) => s.id === strategy)
  if (way && way.id !== AUTO_FAST) q.m = way.token
  return q
}

/** The other way: { name, ids, hoursPerWeek, ordered?, strategy? } from a query, ignoring anything that is not one of ours. */
export function parseResolutionQuery(query = {}) {
  const one = (v) => (Array.isArray(v) ? v[0] : v)
  const name = String(one(query.u) || '').trim()
  const ids = onePerSkill([...new Set(String(one(query.r) || '').split(',').map(tokenId).filter(Boolean))]).slice(0, 12)
  const h = Math.round(Number(one(query.h)))
  const hoursPerWeek = h >= MIN_HOURS_PER_WEEK && h <= MAX_HOURS_PER_WEEK ? h : DEFAULT_HOURS_PER_WEEK
  return { name: /^[A-Za-z0-9 _-]{1,12}$/.test(name) ? name : '', ids, hoursPerWeek, ...(one(query.o) === '1' ? { ordered: true } : {}), ...(STRATEGIES.find((s) => s.token === one(query.m)) ? { strategy: STRATEGIES.find((s) => s.token === one(query.m)).id } : {}) }
}
