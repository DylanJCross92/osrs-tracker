// What a plan reaches next, and on which day: the next level, the next milestone (the next training method it unlocks) and each skill's goal, dated from the plan's
// own pace (the hours its routes take, at the hours a day it is set to). Pure, so it can be tested without a page. The items
// have the shape the dashboard's timeline lays out (see timelineModel in dashboard.js).
import { formatHours, levelAtXp, xpAtLevel } from '@/utils/planner'
import { daysToXp } from '@/utils/plannerTools'
import { formatXp } from '@/utils/osrsSkills'

const MAX_ITEMS = 8

// The day a plan's skill reaches an xp total: after the skills before it, and after any quests that start it off.
const etaAt = (entry, plan, xp, hpd) => (entry.startHours + (plan.questHours || 0)) / hpd + daysToXp(plan, xp, hpd)
const sameMethod = (a, b) => (a.method.id != null && b.method.id != null ? a.method.id === b.method.id : a.method.name === b.method.name)
// The pieces of a route where it moves on to a different method (a skill's first method is where it starts, not a change).
const methodSwitches = (plan) => {
  const timed = (plan.segments || []).filter((seg) => seg.method && seg.hours > 0)
  return timed.filter((seg, n) => n > 0 && !sameMethod(seg, timed[n - 1]))
}

/**
 * @param goals    the plan's goals, in training order
 * @param plans    the calculated plan for each goal (startXp, targetXp, segments, hours)
 * @param timeline buildTimeline() of them: entries with start/end hours and milestones
 * @param hoursPerDay how many hours a day the player trains
 * Each item: { key, kind: 'level' | 'milestone' | 'goal', tag, skill, level, title, detail, etaDays, dateText }, soonest first.
 */
export function planNext(goals, plans, timeline, hoursPerDay, now = new Date()) {
  const hpd = Number(hoursPerDay)
  if (!(hpd > 0)) return []
  const entries = (timeline?.entries || []).map((e, i) => ({ e, i })).filter(({ e }) => !e.done && e.hours > 0)
  if (!entries.length) return []

  const dateText = (d) => new Date(now.getTime() + d * 86_400_000).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
  const left = (plan, xp) => `${formatXp(Math.max(xp - plan.startXp, 0))} XP to go`
  const make = (kind, tag, skill, title, plan, xp, days, extra = '') => ({
    key: `${kind}:${skill}:${xp}`,
    kind,
    tag,
    skill,
    level: levelAtXp(xp, true),
    title,
    detail: `${left(plan, xp)}${extra}`,
    etaDays: days,
    dateText: dateText(days),
  })

  const items = []
  const first = entries[0]
  const firstPlan = plans[first.i]
  const firstSkill = goals[first.i].skill

  // The next level in the skill being trained now.
  const nextLevel = levelAtXp(firstPlan.startXp, true) + 1
  const nextXp = xpAtLevel(nextLevel)
  if (nextXp < firstPlan.targetXp) {
    const item = make('level', 'Next level', firstSkill, `Reach level ${nextLevel} ${firstSkill}`, firstPlan, nextXp, etaAt(first.e, firstPlan, nextXp, hpd))
    items.push(item)
  }

  // The next milestone: the moment the plan moves on to a new training method, in this skill or the first one after it that
  // has one. A skill's first method is not one (it is where you start); only a switch partway through is.
  for (const { e, i } of entries) {
    const plan = plans[i]
    const seg = methodSwitches(plan)[0]
    if (!seg) continue
    const skill = goals[i].skill
    const item = make('milestone', 'Milestone', skill, `Unlock ${seg.method.name}`, plan, seg.fromXp, etaAt(e, plan, seg.fromXp, hpd))
    item.detail = `Level ${levelAtXp(seg.fromXp, true)} ${skill} · ${item.detail}`
    items.push(item)
    break
  }

  // Every skill's goal. The last one is the end of the plan.
  entries.forEach(({ e, i }, n) => {
    const plan = plans[i]
    const skill = goals[i].skill
    const lvl = levelAtXp(plan.targetXp, true)
    const exact = xpAtLevel(lvl) === plan.targetXp
    const title = exact ? `Reach level ${lvl} ${skill}` : `Reach ${formatXp(plan.targetXp)} ${skill} XP`
    const last = n === entries.length - 1 && entries.length > 1
    items.push(make('goal', last ? 'Plan complete' : 'Goal', skill, title, plan, plan.targetXp, Math.max(e.endHours / hpd, etaAt(e, plan, plan.targetXp, hpd)), ` · ${formatHours(e.hours)} of training`))
  })

  // A level that is also a goal is shown once, as the goal.
  const goalKeys = new Set(items.filter((x) => x.kind === 'goal').map((x) => x.key.replace(/^goal:/, '')))
  const unique = items.filter((x) => x.kind !== 'level' || !goalKeys.has(x.key.replace(/^level:/, '')))
  unique.sort((a, b) => a.etaDays - b.etaDays)
  if (unique.length <= MAX_ITEMS) return unique
  // Too many: keep the soonest and always the end of the plan.
  return [...unique.slice(0, MAX_ITEMS - 1), unique[unique.length - 1]]
}

/**
 * Every level the plan reaches, soonest first: { key, skill, level, etaDays, unlock (a method name), goal, significant }. Dated the same
 * way planNext() dates its items. Significant levels are every fifth one, 92 (half the xp to 99), a change of method and the goal.
 */
export function planLevels(goals, plans, timeline, hoursPerDay) {
  const hpd = Number(hoursPerDay)
  if (!(hpd > 0)) return []
  const rows = []
  ;(timeline?.entries || []).forEach((e, i) => {
    if (e.done || !(e.hours > 0)) return
    const plan = plans[i]
    const skill = goals[i].skill
    const target = levelAtXp(plan.targetXp, true)
    const unlocks = new Map(methodSwitches(plan).map((seg) => [levelAtXp(seg.fromXp, true), seg.method.name]))
    for (let level = levelAtXp(plan.currentXp ?? plan.startXp, true) + 1; level <= target; level++) {
      const unlock = unlocks.get(level) || null
      const goal = level === target
      rows.push({ key: `${skill}:${level}`, skill, level, etaDays: etaAt(e, plan, xpAtLevel(level), hpd), unlock, goal, significant: goal || !!unlock || level % 5 === 0 || level === 92 })
    }
  })
  return rows.sort((a, b) => a.etaDays - b.etaDays)
}

/**
 * The levels that fall between the items of timelineModel()'s groups: { before: { [item key]: rows }, after: rows }, where `before` holds the
 * levels reached ahead of that item (and after the one before it) and `after` those past the last. Levels the timeline already shows
 * (in a group or further out) are left out.
 */
export function levelsBetween(levels, groups, later = []) {
  const items = groups.flatMap((g) => g.items)
  const shown = new Set([...items, ...later].map((i) => `${i.skill}:${i.level}`))
  const before = {}
  const after = []
  for (const row of levels) {
    if (shown.has(row.key)) continue
    const next = items.find((i) => row.etaDays <= i.etaDays)
    if (next) (before[next.key] ||= []).push(row)
    else after.push(row)
  }
  return { before, after }
}
