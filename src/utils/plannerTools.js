// Planning helpers built on top of planner.js: strategy resolution, the GP-budget
// optimiser, the sequential training timeline and saved-plan storage/validation.
// Everything here reads the existing method dataset and quest list, it never changes them.

import { cleanPicks } from '@/utils/planPicks'
import { hoursForXp } from '@/utils/methodRates'
import { getMethod } from '@/data/trainingMethods'
import { getQuest } from '@/data/quests'
import { MATERIALS } from '@/data/methodMaterials'
import { recipeParts } from '@/data/methodEconomy'
import { itemsStatus } from '@/utils/methodItems'
import { SKILL_NAMES } from '@/utils/osrsSkills'
import { cleanProfile } from '@/utils/smartProfile'
import { cleanRuns, planIdleDays } from '@/utils/farmingRuns'
import { cleanBuild, cleanIronKind, cleanWorld } from '@/data/builds'
import { startOfGameDay } from '@/utils/gameDay'
import { SAVED_KEY, readSaved } from '@/utils/savedPlans'
import {
  MAX_XP,
  AUTO_FAST,
  AUTO_CHEAP,
  AUTO_PROFIT,
  AUTO_BALANCED,
  AUTO_AFK,
  GLOBAL_STRATEGY,
  GLOBAL_STRATEGIES,
  DEFAULT_GP_VALUE,
  isAuto,
  planGoal,
  planTotals,
  compareMethods,
  cleanOverrides,
  goalCustomFields,
  overrideToken,
  xpAtLevel,
  levelAtXp,
  FIGHTING_SKILLS,
  combatHitpoints,
} from '@/utils/planner'

export const STRATEGY_LABELS = {
  [AUTO_FAST]: 'Fastest',
  [AUTO_CHEAP]: 'Cheapest',
  [AUTO_BALANCED]: 'Balanced',
  [AUTO_AFK]: 'Low effort',
  [AUTO_PROFIT]: 'Most profitable',
}

/** A goal with "follow the global strategy" swapped for the real strategy, ready for planGoal. */
export function resolveGoal(goal, globalStrategy, gpValue) {
  return { ...goal, methodId: goal.methodId === GLOBAL_STRATEGY ? globalStrategy : goal.methodId, gpValuePerHour: gpValue }
}

// --- Budget optimiser -------------------------------------------------------

const MAX_FRONTIER = 500

/** Candidate routes for one goal: the four strategies plus every relevant specific method. */
export function routeOptions(goal) {
  const base = { ...goal }
  const options = []
  const seen = new Set()
  const add = (methodId, label) => {
    const plan = planGoal({ ...base, methodId })
    if (plan.hours == null || !plan.complete) return
    const key = `${Math.round(plan.hours * 100)}|${Math.round((plan.netGp ?? 0) / 1000)}`
    if (seen.has(key)) return
    seen.add(key)
    options.push({ methodId, label, plan, hours: plan.hours, gp: plan.netGp ?? 0, unpriced: plan.netGp == null || plan.gpPartial })
  }
  for (const id of [AUTO_FAST, AUTO_CHEAP, AUTO_BALANCED, AUTO_PROFIT]) add(id, STRATEGY_LABELS[id] + ' route')
  for (const row of compareMethods(base)) add(row.method.id, row.method.name)
  // Routes with unpriced steps could cost anything, so a budget never picks one when a fully priced route exists.
  const priced = options.filter((o) => !o.unpriced)
  return pareto(priced.length ? priced : options)
}

// Keep only routes that no other route beats on both time and gp.
function pareto(items) {
  const sorted = [...items].sort((a, b) => a.hours - b.hours || b.gp - a.gp)
  const out = []
  let bestGp = -Infinity
  for (const it of sorted) {
    if (it.gp > bestGp) {
      out.push(it)
      bestGp = it.gp
    }
  }
  return out
}

function thin(list, max) {
  if (list.length <= max) return list
  const step = list.length / max
  return Array.from({ length: max }, (_, i) => list[Math.floor(i * step)])
}

/**
 * Picks one route per goal so total training time is as low as possible while the combined
 * NET gp stays within the budget (net cost <= budget). This is a net-budget estimate: it does
 * not model the order in which gold is spent and earned, see `startingGpNeeded` for that.
 * goals must already be resolved (no 'global' method ids).
 */
export function optimiseBudget(goals, budget) {
  const active = goals.filter((g) => g.targetXp > g.currentXp)
  const perGoal = active.map((g) => ({ goal: g, options: routeOptions(g) }))
  let frontier = [{ hours: 0, gp: 0, picks: [] }]
  for (const { goal, options } of perGoal) {
    const next = []
    for (const f of frontier) {
      for (const o of options) next.push({ hours: f.hours + o.hours, gp: f.gp + o.gp, picks: [...f.picks, { skill: goal.skill, option: o }] })
    }
    frontier = thin(pareto(next), MAX_FRONTIER)
  }
  const allowed = -Math.abs(budget)
  const feasible = frontier.filter((f) => f.gp >= allowed)
  if (!perGoal.length) return { feasible: true, picks: [], hours: 0, netGp: 0, unpriced: false }
  if (!feasible.length) {
    const cheapest = frontier.reduce((a, b) => (b.gp > a.gp ? b : a))
    return { feasible: false, picks: cheapest.picks, hours: cheapest.hours, netGp: cheapest.gp, shortBy: allowed - cheapest.gp, unpriced: cheapest.picks.some((p) => p.option.unpriced) }
  }
  const best = feasible.reduce((a, b) => (b.hours < a.hours ? b : a))
  return { feasible: true, picks: best.picks, hours: best.hours, netGp: best.gp, unpriced: best.picks.some((p) => p.option.unpriced) }
}

/**
 * Worst-case starting gp a sequence of goals needs, in the order given: spending within a goal is
 * assumed to come before its profit, and profit from earlier goals is allowed to fund later ones.
 */
export function startingGpNeeded(plans) {
  let cum = 0
  let worst = 0
  for (const p of plans) {
    const net = p.netGp ?? 0
    worst = Math.max(worst, -(cum + Math.min(0, net)))
    cum += net
  }
  return Math.max(worst, 0)
}

// --- Timeline ---------------------------------------------------------------

const MILESTONE_LEVELS = [30, 50, 70, 80, 90, 99]

/** Hours into a plan at which the given xp total is reached (0 if it is already covered by the start). */
export function hoursToXp(plan, xp) {
  if (xp <= plan.startXp) return 0
  let hours = 0
  for (const seg of plan.segments) {
    if (seg.hours == null) continue
    if (xp >= seg.toXp) hours += seg.hours
    else {
      if (xp > seg.fromXp) hours += (seg.hours * (xp - seg.fromXp)) / (seg.toXp - seg.fromXp)
      return hours
    }
  }
  return hours
}

// How far through a piece of a route the player is on reaching an xp total, by time: a method with rates that rise with level spends longer on the early part.
function shareOfSegment(seg, xp) {
  const all = seg.method ? hoursForXp(seg.method, seg.fromXp, seg.toXp) : 0
  const share = all > 0 ? hoursForXp(seg.method, seg.fromXp, xp) / all : NaN
  return Number.isFinite(share) ? share : (xp - seg.fromXp) / (seg.toXp - seg.fromXp)
}

/** Days into a plan at which the xp total is reached at `hoursPerDay`. A calendar-paced piece (farming runs) takes its days, however little of them is played. */
export function daysToXp(plan, xp, hoursPerDay) {
  let days = 0
  for (const seg of plan.segments) {
    if (seg.hours == null || xp <= seg.fromXp) continue
    const takes = seg.calendar ? Math.max(seg.days, seg.hours / hoursPerDay) : seg.hours / hoursPerDay
    days += takes * (xp >= seg.toXp ? 1 : shareOfSegment(seg, xp))
  }
  return days
}

/** Skill categories used to colour the timeline rail. */
export const SKILL_CATEGORIES = {
  combat: { label: 'Combat', skills: ['Attack', 'Strength', 'Defence', 'Hitpoints', 'Ranged', 'Prayer', 'Magic'] },
  gathering: { label: 'Gathering', skills: ['Mining', 'Woodcutting', 'Fishing', 'Farming', 'Hunter'] },
  artisan: { label: 'Artisan', skills: ['Smithing', 'Crafting', 'Cooking', 'Fletching', 'Herblore', 'Runecraft', 'Construction', 'Firemaking'] },
  support: { label: 'Support', skills: ['Agility', 'Thieving', 'Slayer', 'Sailing'] },
}
export function categoryOfSkill(skill) {
  return Object.keys(SKILL_CATEGORIES).find((k) => SKILL_CATEGORIES[k].skills.includes(skill)) || 'support'
}

/**
 * Sequential timeline in the order given (skills are not trained at the same time).
 * Returns per-skill start/end dates, level milestones and the running gp balance, plus the overall finish.
 * Every entry also carries its position in training hours so a chart can draw it to scale.
 */
export function buildTimeline(goals, plans, hoursPerDay, startDate = new Date()) {
  const hpd = Number(hoursPerDay) > 0 ? Number(hoursPerDay) : null
  const dateAt = (hours) => (hpd ? new Date(startDate.getTime() + (hours / hpd) * 86_400_000) : null)
  let clock = 0
  let balance = 0
  const entries = goals.map((g, i) => {
    const plan = plans[i]
    const hours = plan.hours || 0
    const startHours = clock
    const milestones = []
    const targetLevel = levelAtXp(plan.targetXp, true)
    if (hours > 0) {
      for (const lvl of MILESTONE_LEVELS) {
        const xp = xpAtLevel(lvl)
        if (xp > plan.startXp && xp <= plan.targetXp) {
          const at = startHours + hoursToXp(plan, xp)
          milestones.push({ level: lvl, date: dateAt(at), hours: at })
        }
      }
      if (!MILESTONE_LEVELS.includes(targetLevel)) milestones.push({ level: targetLevel, date: dateAt(startHours + hours), hours: startHours + hours })
    }
    // Crops growing is time spent waiting, not training: other skills carry on meanwhile, so it only pushes this skill's own end out.
    const idleDays = planIdleDays(plan, hpd)
    clock += hours
    balance += plan.netGp ?? 0
    return {
      skill: g.skill,
      category: categoryOfSkill(g.skill),
      hours,
      startHours,
      endHours: clock,
      startDate: dateAt(startHours),
      endDate: hpd ? new Date(dateAt(clock).getTime() + idleDays * 86_400_000) : null,
      idleDays,
      balance,
      netGp: plan.netGp,
      milestones,
      targetLevel,
      startLevel: levelAtXp(plan.startXp, true),
      xp: Math.max((plan.targetXp || 0) - (plan.startXp || 0), 0),
      done: hours === 0,
    }
  })

  // The plan is done when the last skill is: the sequence of training, or a skill still waiting on its crops, whichever is later.
  const lastDay = hpd ? Math.max(clock / hpd, ...entries.map((e) => e.endHours / hpd + e.idleDays)) : null
  return { entries, totalHours: clock, totalDays: lastDay, finishDate: hpd ? new Date(dateAt(0).getTime() + lastDay * 86_400_000) : null }
}

// --- Live progress ----------------------------------------------------------

/**
 * A goal as it stands today. A goal keeps the XP it started from (so progress is always measured against the original
 * starting point); this returns a copy whose start is moved up to the tracked XP, capped at the target.
 */
export function liveGoalFor(goal, trackedXp) {
  const xp = Number(trackedXp)
  if (trackedXp == null || !Number.isFinite(xp)) return goal
  const current = Math.max(goal.currentXp, Math.min(xp, goal.targetXp))
  return current === goal.currentXp ? goal : { ...goal, currentXp: current }
}

/**
 * Progress against the original plan.
 * `originalPlans` were calculated from each goal's starting XP, `livePlans` from today's XP. The schedule compares the
 * training hours actually done so far with the hours the plan expected to be done by now at the same daily playtime, so
 * changing playtime never makes a plan look ahead or behind on its own.
 */
export function buildProgress(goals, liveGoals, originalPlans, livePlans, hoursPerDay, baselineAt, now = new Date(), activeDays = undefined, hitpointsXp = null) {
  const per = goals.map((g, i) => {
    const live = liveGoals[i].currentXp
    const total = Math.max(0, g.targetXp - g.currentXp)
    const gained = Math.max(0, live - g.currentXp)
    const remaining = Math.max(0, g.targetXp - live)
    const done = remaining === 0
    return {
      skill: g.skill,
      total,
      gained,
      remaining,
      done,
      pct: total > 0 ? Math.min(1, gained / total) : done ? 1 : 0,
      startLevel: levelAtXp(g.currentXp, true),
      liveLevel: levelAtXp(live, true),
      targetLevel: levelAtXp(g.targetXp, true),
      // Training hours this goal was planned to take from its start, and what is left of them now: the timeline is drawn from these.
      hours: originalPlans[i]?.hours || 0,
      hoursLeft: livePlans[i]?.hours || 0,
    }
  })
  const totalXp = per.reduce((a, p) => a + p.total, 0)
  const gainedXp = per.reduce((a, p) => a + p.gained, 0)
  const completedGoals = per.filter((p) => p.done).length
  // Hitpoints from combat (see combatHitpoints), kept apart from the goals' own XP: what the plan brought in all, and what is still to come.
  const fightingGained = per.filter((p) => FIGHTING_SKILLS.includes(p.skill)).reduce((a, p) => a + p.gained, 0)
  const hpNow = Number(hitpointsXp) > 0 ? Number(hitpointsXp) : null
  const hpStart = hpNow == null ? null : Math.max(xpAtLevel(10), hpNow - fightingGained / 3)
  const hitpointsTotal = combatHitpoints(originalPlans, hpStart)?.xp || 0
  const hitpointsLeft = Math.min(hitpointsTotal, combatHitpoints(livePlans, hpNow)?.xp || 0)
  const sumHours = (plans) => plans.reduce((a, p) => a + (p?.hours || 0), 0)
  const originalHours = sumHours(originalPlans)
  const liveHours = sumHours(livePlans)
  const hpd = Number(hoursPerDay) > 0 ? Number(hoursPerDay) : null
  const baseline = baselineAt ? new Date(baselineAt) : null
  // `activeDays` (see utils/planStart.js) replaces the days since the plan was made: null for a plan that has not started (no schedule yet), the
  // days actually spent training for one that has. Left out, the time since the baseline is used, as before.
  const elapsedDays = activeDays !== undefined ? activeDays : baseline && !Number.isNaN(baseline.getTime()) ? Math.max(0, (now - baseline) / 86_400_000) : null
  const aheadDays = hpd && elapsedDays != null ? Math.max(0, originalHours - liveHours) / hpd - elapsedDays : null
  return {
    per,
    totalXp,
    gainedXp,
    remainingXp: Math.max(0, totalXp - gainedXp),
    hitpointsGained: hitpointsTotal - hitpointsLeft,
    hitpointsLeft,
    pct: totalXp > 0 ? Math.min(1, gainedXp / totalXp) : per.length && completedGoals === per.length ? 1 : 0,
    // How much of the planned training time is behind the player. This is what the progress bar shows: a goal that takes twice
    // as long takes twice the room, so the bar reads like a timeline.
    // Every goal reached is always 100%, whatever hours were planned (a plan finished before it started, or time left over for quests that no longer matter).
    timePct: per.length > 0 && completedGoals === per.length ? 1 : originalHours > 0 ? Math.min(1, Math.max(0, (originalHours - liveHours) / originalHours)) : totalXp > 0 ? Math.min(1, gainedXp / totalXp) : 0,
    completedGoals,
    goalCount: per.length,
    complete: per.length > 0 && completedGoals === per.length,
    originalHours,
    liveHours,
    elapsedDays,
    aheadDays,
    schedule: aheadDays == null ? null : aheadDays > 0.5 ? 'ahead' : aheadDays < -0.5 ? 'behind' : 'on',
  }
}

/**
 * When will the plan really finish, going by how fast the player has actually been gaining XP in the goal skills?
 * `snapshots` is the player's tracked history (oldest first, each with capturedAt and skills[skill].xp). The pace is measured
 * since the plan started (all of it, not just recent days; `windowDays` can cap it), and compared with the planned finish date.
 * Returns { status: 'early' | 'late' | 'on', ... } or { status: 'none', reason } when there is too little to go on.
 * A pace that would not finish within MAX_PACE_DAYS is too little: a few stray XP would otherwise put the finish centuries away.
 *
 * XP a day is not the same in every skill, so one blended rate cannot be carried from one skill to the next. When the plan's
 * per-goal numbers (`per`, from buildProgress) and the hours still to train (`liveHours`) are given, the recent gains are turned
 * into hours of planned training instead (each skill's XP divided by that skill's own planned XP an hour). That says how many
 * hours a day are really being trained, and every skill still to come is then finished at its own rate.
 */
export const MAX_PACE_DAYS = 5 * 365

export function projectFinish({ snapshots, goals, remainingXp, plannedDays, baselineAt, now = new Date(), windowDays = Infinity, per = null, liveHours = null }) {
  if (!remainingXp || remainingXp <= 0) return { status: 'none', reason: 'complete' }
  const baseline = baselineAt ? new Date(baselineAt) : null
  if (!baseline || Number.isNaN(baseline.getTime()) || !goals?.length) return { status: 'none', reason: 'no-baseline' }
  const windowStart = new Date(Math.max(baseline.getTime(), now.getTime() - windowDays * 86_400_000))
  const sumAt = (snap) => goals.reduce((a, g) => a + (Number(snap.skills?.[g.skill]?.xp) || 0), 0)
  const rows = (snapshots || [])
    .map((s) => ({ t: new Date(s.capturedAt).getTime(), xp: sumAt(s), skills: s.skills }))
    .filter((r) => !Number.isNaN(r.t) && r.t <= now.getTime())
    .sort((a, b) => a.t - b.t)
  if (!rows.length) return { status: 'none', reason: 'no-history' }
  // Where the goal skills stood when the window opened: the newest snapshot before it, or the plan's own starting XP when the
  // window opens at the plan's start.
  const before = [...rows].reverse().find((r) => r.t <= windowStart.getTime())
  const startXp = before ? before.xp : windowStart.getTime() === baseline.getTime() ? goals.reduce((a, g) => a + g.currentXp, 0) : rows[0].xp
  const startT = before || windowStart.getTime() === baseline.getTime() ? windowStart.getTime() : rows[0].t
  // The pace is measured up to the newest snapshot: XP gained since then is not known yet, so counting that time as a day of
  // nothing would make the pace look slower every hour that passes between refreshes.
  const days = (rows[rows.length - 1].t - startT) / 86_400_000
  if (days < 1) return { status: 'none', reason: 'too-soon' }
  const gained = Math.max(0, rows[rows.length - 1].xp - startXp)
  if (gained <= 0) return { status: 'none', reason: 'no-gain' }
  const xpPerDay = gained / days
  // Each goal skill's own gain in the window (never past its target), and what that is worth in planned training hours.
  const last = rows[rows.length - 1]
  const skillGain = {}
  let hoursDone = 0
  // A skill's own pace is measured from when the plan moved on to it (the goals before it were done), not from the plan's start, so the days spent on the
  // skills before it do not make it look slow. A skill the plan has not moved on to yet (or the first one) is measured from the plan's start.
  const reachedBy = (skills, j) => (Number(skills?.[goals[j].skill]?.xp) || 0) >= goals[j].targetXp || goals[j].currentXp >= goals[j].targetXp
  const movedOnAt = (i) => (i === 0 ? null : rows.find((r) => r.t >= startT && goals.slice(0, i).every((_, j) => reachedBy(r.skills, j))) || null)
  goals.forEach((g, i) => {
    const from = Math.max(g.currentXp, before ? Number(before.skills?.[g.skill]?.xp) || 0 : windowStart.getTime() === baseline.getTime() ? g.currentXp : Number(rows[0].skills?.[g.skill]?.xp) || 0)
    const gain = Math.max(0, Math.min(Number(last.skills?.[g.skill]?.xp) || 0, g.targetXp) - from)
    const moved = movedOnAt(i)
    if (moved && moved.t < last.t) {
      const own = Math.max(0, Math.min(Number(last.skills?.[g.skill]?.xp) || 0, g.targetXp) - Math.max(g.currentXp, Number(moved.skills?.[g.skill]?.xp) || 0))
      // Under a day on the skill, the gain so far counts as one day's, so a few hours of play are not blown up into a huge daily pace.
      skillGain[g.skill] = own / Math.max((last.t - moved.t) / 86_400_000, 1)
    } else skillGain[g.skill] = gain / days
    const p = per?.[i]
    if (p && p.hours > 0) hoursDone += gain / (p.total / p.hours)
  })
  const byHours = !!per && liveHours != null
  const effHoursPerDay = byHours ? hoursDone / days : null
  if (byHours && !(effHoursPerDay > 0)) return { status: 'none', reason: 'no-gain' }
  const daysLeft = byHours ? liveHours / effHoursPerDay : remainingXp / xpPerDay
  if (daysLeft > MAX_PACE_DAYS) return { status: 'none', reason: 'too-slow' }
  const projected = new Date(now.getTime() + daysLeft * 86_400_000)
  const planned = plannedDays != null ? new Date(baseline.getTime() + plannedDays * 86_400_000) : null
  const diffDays = planned ? (planned.getTime() - projected.getTime()) / 86_400_000 : null
  return {
    status: diffDays == null ? 'none' : diffDays > 0.5 ? 'early' : diffDays < -0.5 ? 'late' : 'on',
    xpPerDay,
    skillGain,
    effHoursPerDay,
    windowDays: Math.max(1, Math.round(days)),
    daysLeft,
    projected,
    planned,
    diffDays,
  }
}

/**
 * Everything the pace chart draws, in days since the plan's stats were taken (day 0) and XP gained in the goal skills.
 *  - planned:   the plan's own schedule, goal after goal (each goal climbs at its own planned XP per hour of play)
 *  - actual:    what the tracked history says was really gained, ending at the live total
 *  - projected: from now, at the pace the player has really kept, to the full amount (null when there is no pace to go on)
 * Also the pace the plan needs from now on to land on its planned date. Null when there is nothing to draw.
 */
export function paceSeries({ snapshots, goals, progress, hoursPerDay, baselineAt, projection, only = -1, complete = false, now = new Date() }) {
  const hpd = Number(hoursPerDay)
  const baseline = baselineAt ? new Date(baselineAt) : null
  // `only` is the position of one goal to look at on its own. It keeps its place on the timeline (it starts when the goals before it
  // are done); everything else about the plan is left out of the numbers and the lines.
  const solo = only >= 0 && only < (progress?.per?.length || 0) ? progress.per[only] : null
  const totalXp = solo ? solo.total : progress?.totalXp
  const gainedXp = solo ? solo.gained : progress?.gainedXp
  const remainingXp = solo ? solo.remaining : progress?.remainingXp
  if (!progress || !goals?.length || !(hpd > 0) || !baseline || Number.isNaN(baseline.getTime()) || !(totalXp > 0)) return null
  const DAY = 86_400_000
  const dayOf = (t) => (t - baseline.getTime()) / DAY
  const nowDay = Math.max(0, dayOf(now.getTime()))

  // Planned: a straight climb through each goal in training order.
  const planned = [{ day: 0, xp: 0 }]
  const marks = []
  const endDays = []
  let hours = 0
  let xp = 0
  progress.per.forEach((p, i) => {
    const startDay = hours / hpd
    hours += p.hours
    const point = { day: hours / hpd, xp: solo ? p.total : (xp += p.total) }
    endDays.push(point.day)
    if (solo) {
      // Flat until this goal's turn, then up to its own total.
      if (i === only) {
        if (startDay > 0) planned.push({ day: startDay, xp: 0 })
        planned.push(point)
      }
      return
    }
    planned.push(point)
    if (p.total > 0) marks.push({ skill: p.skill, targetLevel: p.targetLevel, ...point })
  })
  const plannedDays = solo ? endDays[only] : hours / hpd

  // Actual: the goal skills' XP since the start, at each tracked snapshot, never counting past a goal's own target.
  const counted = solo ? [goals[only]] : goals
  const gainedAt = (skills) => counted.reduce((a, g) => a + Math.max(0, Math.min(Number(skills?.[g.skill]?.xp) || 0, g.targetXp) - g.currentXp), 0)
  const rows = (snapshots || [])
    .map((s) => ({ t: new Date(s.capturedAt).getTime(), skills: s.skills }))
    .filter((r) => !Number.isNaN(r.t) && r.t > baseline.getTime() && r.t < now.getTime())
    .sort((a, b) => a.t - b.t)
  const actual = [{ day: 0, xp: 0 }]
  let best = 0
  // A finished plan's line stops on the day the last goal was reached, not on today.
  let finishDay = null
  // A finished plan's goal markers sit where each skill really reached its target (on the line of what was done), not where the plan meant it to.
  const reached = new Map()
  for (const r of rows) {
    best = Math.max(best, gainedAt(r.skills)) // XP only ever goes up; a stray lower reading never dips the line
    actual.push({ day: dayOf(r.t), xp: Math.min(best, totalXp) })
    if (complete && !solo) {
      for (const g of goals) {
        if (!reached.has(g.skill) && Number(r.skills?.[g.skill]?.xp) >= g.targetXp) reached.set(g.skill, { day: dayOf(r.t), xp: Math.min(best, totalXp) })
      }
    }
    if (complete && best >= totalXp) {
      finishDay = dayOf(r.t)
      break
    }
  }
  if (finishDay == null) actual.push({ day: nowDay, xp: Math.min(Math.max(best, gainedXp), totalXp) })
  const shownDay = complete && finishDay != null ? finishDay : nowDay
  if (complete && !solo) for (const m of marks) if (reached.has(m.skill)) Object.assign(m, reached.get(m.skill))

  const hasPace = projection && projection.status !== 'none' && projection.xpPerDay > 0
  // With the real hours a day known, every skill still to come is drawn at its own rate: the line bends where the plan moves on.
  let projected = null
  let projectedDay = null
  if (hasPace) {
    projected = [{ day: nowDay, xp: gainedXp }]
    if (projection.effHoursPerDay > 0) {
      let day = nowDay
      let at = gainedXp
      for (let i = 0; i < progress.per.length; i++) {
        const p = progress.per[i]
        if (p.done) continue
        if (solo && i > only) break
        const next = day + p.hoursLeft / projection.effHoursPerDay
        if (solo && i < only) {
          day = next // goals before it take their time first; this one stays where it is
          continue
        }
        if (solo && day > nowDay) projected.push({ day, xp: at })
        day = next
        at += p.remaining
        projected.push({ day, xp: at })
      }
      projectedDay = day
    } else {
      projectedDay = nowDay + projection.daysLeft
      projected.push({ day: projectedDay, xp: totalXp })
    }
  }

  // The skill being trained now: what finishing it on schedule asks, and what it is really getting.
  const curIdx = solo ? (solo.done ? -1 : only) : progress.per.findIndex((p) => !p.done)
  let current = null
  if (curIdx >= 0) {
    const p = progress.per[curIdx]
    const left = endDays[curIdx] - nowDay
    current = {
      skill: p.skill,
      remaining: p.remaining,
      endDay: endDays[curIdx],
      neededPerDay: p.remaining > 0 && left >= 1 ? p.remaining / left : null,
      paceXpPerDay: hasPace && projection.skillGain ? projection.skillGain[p.skill] ?? 0 : null,
    }
  }

  // What the plan asks of the player from here: the rest of the XP spread over the days left before the planned finish.
  const daysLeftPlanned = plannedDays - nowDay
  const neededPerDay = remainingXp > 0 && daysLeftPlanned >= 1 ? remainingXp / daysLeftPlanned : null
  return {
    baseline,
    totalXp,
    nowDay: shownDay,
    completed: Boolean(complete),
    // The XP the counted skills had when the plan started (the chart of a finished plan is drawn from here, not from zero).
    startXp: counted.reduce((a, g) => a + (Number(g.currentXp) || 0), 0),
    plannedDays,
    plannedPerDay: plannedDays > 0 ? totalXp / plannedDays : null,
    neededPerDay,
    current,
    overdue: remainingXp > 0 && daysLeftPlanned < 1,
    projectedDay,
    planned,
    marks,
    actual,
    projected,
    endDay: Math.max(plannedDays, projectedDay ?? 0, shownDay),
  }
}

/**
 * XP gained since the game day began (6 AM Eastern, the same day the rest of the site uses), in the goal skills only.
 * `snapshots` is the tracked history, oldest first; `currentXp` maps skill to its XP now. The day starts from the newest
 * snapshot taken before 6 AM, or from the first snapshot when there is none. Null when nothing was gained.
 */
export function gainedToday(snapshots, currentXp, now = Date.now()) {
  const rows = (snapshots || []).map((s) => ({ t: new Date(s.capturedAt).getTime(), skills: s.skills || {} })).filter((r) => !Number.isNaN(r.t)).sort((a, b) => a.t - b.t)
  if (!rows.length) return null
  const dayStart = startOfGameDay(now)
  const before = [...rows].reverse().find((r) => r.t <= dayStart) || rows[0]
  const skills = []
  for (const [skill, xp] of Object.entries(currentXp)) {
    const start = Number(before.skills[skill]?.xp)
    if (Number.isFinite(start) && Number.isFinite(xp) && xp > start) skills.push({ skill, gained: xp - start })
  }
  if (!skills.length) return null
  skills.sort((a, b) => b.gained - a.gained)
  return { total: skills.reduce((a, x) => a + x.gained, 0), skills }
}

// --- Sharing ------------------------------------------------------------------

/** Totals for a saved or shared plan from its own start, with no personal data: used for share previews and the public page. */
export function summarizePlan(plan) {
  const goals = plan.goals || []
  const plans = goals.map((g) => planGoal(resolveGoal(g, plan.globalStrategy, plan.gpValue)))
  const t = planTotals(plans, plan.hoursPerDay, plan.hitpointsXp)
  return {
    totalHours: t.totalHours,
    netGp: t.netGp,
    days: t.days,
    totalXp: t.totalXp,
    goals: goals.map((g) => ({ skill: g.skill, fromLevel: levelAtXp(g.currentXp, true), toLevel: levelAtXp(g.targetXp, true) })),
  }
}

/** The body the server expects when a saved plan is made public. */
export function sharePayload(saved, mode) {
  return {
    planId: saved.id,
    name: saved.name,
    rsn: saved.player?.rsn || '',
    mode,
    plan: { hoursPerDay: saved.hoursPerDay, globalStrategy: saved.globalStrategy, gpValue: saved.gpValue, statsAt: saved.statsAt || null, goals: saved.goals },
    summary: summarizePlan(saved),
  }
}

/** What is sent to put a saved plan on a profile: its id and name, the skills and targets, and the whole plan as a public copy ({ plan, summary }). */
export function profilePlanPayload(saved) {
  return {
    planId: saved.id,
    name: saved.name,
    goals: saved.goals.map((g) => ({ skill: g.skill, targetXp: g.targetXp })),
    plan: { hoursPerDay: saved.hoursPerDay, globalStrategy: saved.globalStrategy, gpValue: saved.gpValue, statsAt: saved.statsAt || null, goals: saved.goals },
    summary: summarizePlan(saved),
  }
}

// --- Saved plans (browser storage only, no accounts) -------------------------

export const PLAN_FORMAT = 'tickgains-plan'
export const PLAN_VERSION = 1

function writeSaved(list) {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(list))
    return true
  } catch {
    return false
  }
}

export const listSavedPlans = () => readSaved().sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))

const newId = () => `p_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

/** Whose plan a plan was copied from, as { username, displayName, planName, planId }, or null. */
export function cleanOrigin(o) {
  if (!o || typeof o !== 'object' || typeof o.username !== 'string' || !o.username.trim()) return null
  const clip = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n)
  return { username: clip(o.username, 12), displayName: clip(o.displayName || o.username, 12), planName: clip(o.planName, 60), planId: /^[\w-]{1,40}$/.test(String(o.planId ?? '')) ? String(o.planId) : '' }
}

/** Build the stored shape of a plan from planner state. */
export function snapshotPlan(state, name, existing = {}) {
  const now = new Date().toISOString()
  return {
    id: existing.id || newId(),
    name: String(name || 'My plan').trim().slice(0, 60) || 'My plan',
    version: PLAN_VERSION,
    createdAt: existing.createdAt || now,
    updatedAt: now,
    player: { rsn: state.rsn || '', id: state.playerId ?? null },
    statsAt: state.statsAt || null,
    // When the person started the plan, or that it is not started yet (otherwise it starts by itself on the first XP gained, see utils/planStart.js).
    ...((state.startedAt ?? existing.startedAt) ? { startedAt: state.startedAt ?? existing.startedAt } : {}),
    ...((state.startHold ?? existing.startHold) === true && !(state.startedAt ?? existing.startedAt) ? { startHold: true } : {}),
    ...((state.startDated ?? existing.startDated) === true && (state.startedAt ?? existing.startedAt) ? { startDated: true } : {}),
    globalStrategy: state.globalStrategy,
    gpValue: state.gpValue,
    budget: state.budget || null,
    hoursPerDay: state.hoursPerDay,
    ...(state.members === false ? { members: false } : {}),
    ...(state.iron === true ? { iron: true } : {}),
    ...(cleanBuild(state.build) !== 'main' ? { build: cleanBuild(state.build) } : {}),
    ...(state.iron === true && cleanIronKind(state.ironKind) !== 'standard' ? { ironKind: cleanIronKind(state.ironKind) } : {}),
    ...(state.iron !== true && cleanWorld(state.world) === 'hardcore' ? { world: 'hardcore' } : {}),
    ...(state.smart ? { smart: cleanProfile(state.smart) } : {}),
    // Whose plan this was copied from, so the original creator stays credited: { username, displayName, planName }.
    ...(cleanOrigin(state.origin ?? existing.origin) ? { origin: cleanOrigin(state.origin ?? existing.origin) } : {}),
    ...(cleanPicks(state.picks ?? existing.picks) ? { picks: cleanPicks(state.picks ?? existing.picks) } : {}),
    goals: state.goals.map((g) => ({
      skill: g.skill,
      currentXp: g.currentXp,
      targetXp: g.targetXp,
      methodId: g.methodId,
      customXpPerHour: g.customXpPerHour || 0,
      ...goalCustomFields(g),
      quests: [...(g.quests || [])],
      ...(g.allowedMethodIds?.length ? { allowedMethodIds: [...g.allowedMethodIds] } : {}),
      ...(cleanOverrides(g.overrides).length ? { overrides: cleanOverrides(g.overrides) } : {}),
      ...(g.farmRuns ? { farmRuns: cleanRuns(g.farmRuns) } : {}),
    })),
  }
}

/** What makes two versions of a plan "the same" for saving: the goals and the settings that change its numbers. */
export function planFingerprint(p) {
  return JSON.stringify([
    Number(p.hoursPerDay),
    p.globalStrategy,
    Number(p.gpValue),
    p.members === false ? 'free' : 'members',
    p.iron === true ? 'iron' : 'main',
    cleanBuild(p.build),
    p.iron === true ? cleanIronKind(p.ironKind) : 'standard',
    p.iron !== true && cleanWorld(p.world) === 'hardcore' ? 'hardcore' : 'normal',
    (p.goals || []).map((g) => [g.skill, g.currentXp, g.targetXp, g.methodId, g.customXpPerHour || 0, g.methodId === 'custom' ? goalCustomFields(g) : null, [...(g.quests || [])], g.allowedMethodIds?.length ? [...g.allowedMethodIds] : null, cleanOverrides(g.overrides).map(overrideToken), g.farmRuns ? cleanRuns(g.farmRuns) : null]),
  ])
}

export function savePlan(plan) {
  const list = readSaved()
  const i = list.findIndex((p) => p.id === plan.id)
  if (i >= 0) list[i] = plan
  else list.push(plan)
  return writeSaved(list) ? plan : null
}

export function deletePlan(id) {
  return writeSaved(readSaved().filter((p) => p.id !== id))
}

export function renamePlan(id, name) {
  const list = readSaved()
  const p = list.find((x) => x.id === id)
  if (!p) return null
  p.name = String(name || '').trim().slice(0, 60) || p.name
  p.updatedAt = new Date().toISOString()
  writeSaved(list)
  return p
}

/** Changes some fields of a saved plan (the start of a plan, see utils/planStart.js). A field set to null or '' is removed. Returns the plan, or null if there is none. */
export function patchPlan(id, patch) {
  const list = readSaved()
  const p = list.find((x) => x.id === id)
  if (!p) return null
  for (const [key, value] of Object.entries(patch || {})) {
    if (value === null || value === '' || value === undefined) delete p[key]
    else p[key] = value
  }
  p.updatedAt = new Date().toISOString()
  writeSaved(list)
  return p
}

export function duplicatePlan(id) {
  const list = readSaved()
  const p = list.find((x) => x.id === id)
  if (!p) return null
  const now = new Date().toISOString()
  const copy = { ...JSON.parse(JSON.stringify(p)), id: newId(), name: `${p.name} (copy)`.slice(0, 60), createdAt: now, updatedAt: now }
  list.push(copy)
  writeSaved(list)
  return copy
}

const num = (v, lo, hi, fallback) => {
  const n = Number(v)
  return Number.isFinite(n) ? Math.min(Math.max(n, lo), hi) : fallback
}

/**
 * Validate and clean a plan from JSON (an import or a stored plan). Unknown skills are dropped, numbers clamped, and
 * a method that no longer exists falls back to following the global strategy. Returns { plan, warnings } or { error }.
 */
export function validatePlan(raw) {
  let obj = raw
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw)
    } catch {
      return { error: 'That is not valid JSON.' }
    }
  }
  if (!obj || typeof obj !== 'object') return { error: 'That file does not contain a plan.' }
  if (obj.format !== undefined && obj.format !== PLAN_FORMAT) return { error: 'That file is not a TickGains plan.' }
  if (obj.version !== undefined && Number(obj.version) > PLAN_VERSION) return { error: 'That plan was made with a newer version of the planner.' }
  const src = obj.plan && typeof obj.plan === 'object' ? obj.plan : obj
  if (!Array.isArray(src.goals)) return { error: 'That plan has no goals.' }

  const warnings = []
  const seen = new Set()
  const goals = []
  for (const g of src.goals.slice(0, 24)) {
    if (!g || !SKILL_NAMES.includes(g.skill)) {
      warnings.push('Skipped a goal for an unknown skill.')
      continue
    }
    if (seen.has(g.skill)) {
      warnings.push(`Skipped a duplicate ${g.skill} goal.`)
      continue
    }
    seen.add(g.skill)
    let methodId = g.methodId
    if (methodId !== 'custom' && methodId !== GLOBAL_STRATEGY && !isAuto(methodId) && !getMethod(methodId)) {
      warnings.push(`${g.skill}: the saved method is no longer available, so it now follows the global strategy.`)
      methodId = GLOBAL_STRATEGY
    }
    goals.push({
      skill: g.skill,
      currentXp: Math.floor(num(g.currentXp, 0, MAX_XP, 0)),
      targetXp: Math.floor(num(g.targetXp, 0, MAX_XP, MAX_XP)),
      methodId,
      customXpPerHour: Math.floor(num(g.customXpPerHour, 0, 10_000_000, 0)),
      ...goalCustomFields({ ...g, methodId }),
      quests: Array.isArray(g.quests) ? g.quests.filter((id) => getQuest(id)) : [],
      ...(Array.isArray(g.allowedMethodIds) ? { allowedMethodIds: g.allowedMethodIds.filter((id) => getMethod(id)?.skill === g.skill) } : {}),
      ...(Array.isArray(g.overrides) ? { overrides: cleanOverrides(g.overrides).filter((o) => o.methodId === 'custom' || getMethod(o.methodId)?.skill === g.skill) } : {}),
      ...(g.skill === 'Farming' && g.farmRuns && typeof g.farmRuns === 'object' ? { farmRuns: cleanRuns(g.farmRuns) } : {}),
    })
  }
  if (!goals.length) return { error: 'That plan has no usable goals.' }

  const plan = {
    id: typeof src.id === 'string' && src.id ? src.id : newId(),
    name: String(src.name || 'Imported plan').trim().slice(0, 60) || 'Imported plan',
    version: PLAN_VERSION,
    createdAt: typeof src.createdAt === 'string' ? src.createdAt : new Date().toISOString(),
    updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : new Date().toISOString(),
    player: { rsn: String(src.player?.rsn || '').slice(0, 12), id: src.player?.id ?? null },
    statsAt: typeof src.statsAt === 'string' ? src.statsAt : null,
    ...(typeof src.startedAt === 'string' && Number.isFinite(Date.parse(src.startedAt)) ? { startedAt: src.startedAt } : {}),
    ...(src.startHold === true && !src.startedAt ? { startHold: true } : {}),
    ...(src.startDated === true && typeof src.startedAt === 'string' && Number.isFinite(Date.parse(src.startedAt)) ? { startDated: true } : {}),
    globalStrategy: GLOBAL_STRATEGIES.includes(src.globalStrategy) ? src.globalStrategy : AUTO_FAST,
    gpValue: Math.floor(num(src.gpValue, 0, 1_000_000_000, DEFAULT_GP_VALUE)),
    budget: src.budget ? Math.floor(num(src.budget, 0, 100_000_000_000, 0)) || null : null,
    hoursPerDay: num(src.hoursPerDay, 0.25, 24, 2),
    ...(src.members === false ? { members: false } : {}),
    ...(src.iron === true ? { iron: true } : {}),
    ...(cleanBuild(src.build) !== 'main' ? { build: cleanBuild(src.build) } : {}),
    ...(src.iron === true && cleanIronKind(src.ironKind) !== 'standard' ? { ironKind: cleanIronKind(src.ironKind) } : {}),
    ...(src.iron !== true && cleanWorld(src.world) === 'hardcore' ? { world: 'hardcore' } : {}),
    ...(src.smart && typeof src.smart === 'object' ? { smart: cleanProfile(src.smart) } : {}),
    ...(cleanOrigin(src.origin) ? { origin: cleanOrigin(src.origin) } : {}),
    ...(cleanPicks(src.picks) ? { picks: cleanPicks(src.picks) } : {}),
    goals,
  }
  return { plan, warnings }
}

// --- Materials ----------------------------------------------------------------

/**
 * Items needed to reach each level of a plan, for the item-based steps of its route. For every level the
 * highest-xp item usable at that level is chosen and the quantity covers that level's xp (rounded up).
 * Returns { rows: [{ level, method, items: [{ name, qty }] }], totals: [{ name, qty }] }.
 */
export function materialsForPlan(plan) {
  const rows = []
  const totals = new Map()
  const untracked = new Set()
  const supplies = new Set()
  let actions = 0
  const guessed = new Set()
  const add = (items, level, method) => {
    rows.push({ level, method, items })
    for (const it of items) {
      totals.set(it.name, (totals.get(it.name) || 0) + it.qty)
      if (it.approx) guessed.add(it.name)
    }
  }
  for (const seg of plan.segments || []) {
    const status = itemsStatus(seg.method)
    if (status === 'untracked') untracked.add(seg.method.name)
    else if (status === 'supplies') supplies.add(seg.method.name)
    const list = seg.method && MATERIALS[seg.method.id]
    if (list) {
      for (let lvl = levelAtXp(seg.fromXp, true); lvl < levelAtXp(seg.toXp - 1, true) + 1; lvl++) {
        const from = Math.max(xpAtLevel(lvl), seg.fromXp)
        const to = Math.min(xpAtLevel(lvl + 1), seg.toXp)
        const need = to - from
        if (need <= 0) continue
        const usable = list.filter((it) => it.level <= lvl)
        if (!usable.length) continue
        const best = usable.reduce((a, b) => (b.xp > a.xp ? b : a))
        const count = need / best.xp
        actions += count
        const items = [{ name: best.name, qty: Math.ceil(count * best.qty), ...(best.approx ? { approx: true } : {}) }]
        for (const e of best.extra) items.push({ name: e.name, qty: Math.ceil(count * e.qty), ...(best.approx ? { approx: true } : {}) })
        add(items, lvl + 1, seg.method.name)
      }
      continue
    }
    // A method with a recipe uses what its recipe says for every action the stretch of xp takes.
    // A method whose recipe changes with level (a better bolt at a higher level) is taken piece by piece.
    for (const part of seg.method ? recipeParts(seg.method.id, seg.fromXp, seg.toXp) : []) {
      const recipe = part.recipe
      if (!recipe.inputs?.length) continue
      const count = (part.toXp - part.fromXp) / recipe.xpPerAction
      actions += count
      add(recipe.inputs.map(([name, qty]) => ({ name, qty: Math.ceil(count * qty) })), (part.toXp === seg.toXp ? seg.endLevel : null) ?? levelAtXp(part.toXp - 1, true) + 1, seg.method.name)
    }
  }
  return { rows, totals: [...totals].map(([name, qty]) => ({ name, qty, ...(guessed.has(name) ? { approx: true } : {}) })), actions: Math.ceil(actions), untracked: [...untracked], supplies: [...supplies] }
}

/** Combine several plans' materials into one shopping list. */
export function mergeMaterials(plans) {
  const totals = new Map()
  for (const p of plans) for (const t of materialsForPlan(p).totals) totals.set(t.name, (totals.get(t.name) || 0) + t.qty)
  return [...totals].map(([name, qty]) => ({ name, qty }))
}
