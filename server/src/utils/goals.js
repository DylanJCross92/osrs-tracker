import { SKILL_NAMES } from '../services/osrsHiscores.service.js'
import { MAX_LEVEL, MAX_XP, xpAtLevel } from './xp.js'
import { formatXp } from './format.js'

// Public profile goals: a skill and either a level or an XP total. Pure helpers (no database) so they can be tested.
export const MAX_ACTIVE_GOALS = 6
export { MAX_XP, MAX_LEVEL, xpAtLevel }

const fmt = formatXp

/** { skill, type, target } from a request, cleaned, or null when it is not a real goal. */
export function cleanGoalInput(input) {
  if (!input || typeof input !== 'object') return null
  const skill = String(input.skill || '')
  if (!SKILL_NAMES.includes(skill)) return null
  const type = input.type === 'level' || input.type === 'xp' ? input.type : null
  const target = Math.floor(Number(input.target))
  if (!type || !Number.isFinite(target)) return null
  if (type === 'level' && (target < 2 || target > MAX_LEVEL)) return null
  if (type === 'xp' && (target < 1 || target > MAX_XP)) return null
  return { skill, type, target }
}

export const goalTargetXp = (g) => (g.type === 'level' ? xpAtLevel(g.target) : g.target)
export const goalTitle = (g) => (g.type === 'level' ? `${g.target} ${g.skill}` : `${fmt(g.target)} ${g.skill} XP`)

/** Where a goal stands for a given current XP. */
export function goalProgress(g, currentXp) {
  const targetXp = goalTargetXp(g)
  const xp = Math.max(Number(currentXp) || 0, 0)
  return {
    targetXp,
    currentXp: xp,
    percent: Math.min(Math.floor((xp / targetXp) * 100), 100),
    remainingXp: Math.max(targetXp - xp, 0),
    reached: xp >= targetXp,
  }
}

// --- A whole plan as the profile's goal -------------------------------------------------------------------------------------
export const MAX_PLAN_GOALS = 30
const PLAN_ID = /^[A-Za-z0-9_-]{1,64}$/

/** A target in XP as a profile goal: a level when the XP is exactly a level (2 to 126), otherwise an XP amount. */
export function targetFromXp(xp) {
  const n = Math.round(Number(xp))
  for (let level = 2; level <= MAX_LEVEL; level++) if (xpAtLevel(level) === n) return { type: 'level', target: level }
  return { type: 'xp', target: n }
}

/**
 * A plan sent by its owner, cleaned: { planId, name, goals: [{ skill, type, target }] } in plan order, one goal per skill,
 * or null when it is not usable. Each goal arrives as { skill, targetXp }.
 */
export function cleanPlanInput(input) {
  if (!input || typeof input !== 'object') return null
  const planId = String(input.planId || '')
  if (!PLAN_ID.test(planId)) return null
  const name = String(input.name || '').trim().slice(0, 60) || 'Training plan'
  if (!Array.isArray(input.goals) || !input.goals.length || input.goals.length > MAX_PLAN_GOALS) return null
  const seen = new Set()
  const goals = []
  for (const g of input.goals) {
    const skill = String(g?.skill || '')
    const xp = Math.round(Number(g?.targetXp))
    if (!SKILL_NAMES.includes(skill) || !Number.isFinite(xp) || xp < 1 || xp > MAX_XP) return null
    if (seen.has(skill)) continue
    seen.add(skill)
    goals.push({ skill, ...targetFromXp(xp) })
  }
  return { planId, name, goals }
}

/** Overall progress of a plan's goals (each with targetXp, currentXp, reached): the XP gained toward all the targets, and how many are reached. */
export function planSummary(goals) {
  const total = goals.reduce((s, g) => s + g.targetXp, 0)
  const done = goals.reduce((s, g) => s + (g.reached ? g.targetXp : Math.min(g.currentXp, g.targetXp)), 0)
  return { percent: total ? Math.min(Math.floor((done / total) * 100), 100) : 0, reached: goals.filter((g) => g.reached).length, count: goals.length }
}

const NAME_RE = /^[A-Za-z0-9 _-]{1,12}$/
/** Who a plan was copied from, as { username, displayName, planName, planId }, or null. A plan made from someone else's credits them. */
export function cleanOrigin(o) {
  if (!o || typeof o !== 'object') return null
  const username = typeof o.username === 'string' && NAME_RE.test(o.username.trim()) ? o.username.trim() : ''
  if (!username) return null
  const displayName = typeof o.displayName === 'string' && NAME_RE.test(o.displayName.trim()) ? o.displayName.trim() : username
  const planName = String(o.planName ?? '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60)
  const planId = typeof o.planId === 'string' && /^[\w-]{1,40}$/.test(o.planId) ? o.planId : ''
  return { username, displayName, planName, planId }
}

/** The window the "most active plan" is measured over. */
export const ACTIVITY_DAYS = 7

/**
 * How much a player has done toward a plan lately: the XP gained in the plan's skills since `then` (skills a week or so ago), counting only what still counted
 * toward each target, so XP past a target adds nothing. `goals`: [{ skill, targetXp }]; `now` and `then`: { [skill]: { xp } }.
 */
export function planActivity(goals, now, then) {
  let sum = 0
  for (const g of goals || []) {
    const before = Number(then?.[g.skill]?.xp ?? 0)
    const after = Number(now?.[g.skill]?.xp ?? 0)
    sum += Math.min(Math.max(after - before, 0), Math.max(Number(g.targetXp) - before, 0))
  }
  return Math.round(sum)
}

/**
 * The plan to put in the profile header: the most active one. Plans being worked on come before finished ones, then the most XP gained toward the plan lately,
 * then the one the owner changed last. `plans`: [{ planId, activity, percent, count, updatedAt }]. Returns its planId, or null for none.
 */
export function pickHeaderPlan(plans) {
  const open = (p) => !(p.count > 0 && p.percent >= 100)
  const ranked = [...(plans || [])].sort(
    (a, b) => Number(open(b)) - Number(open(a)) || (b.activity || 0) - (a.activity || 0) || new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  )
  return ranked[0]?.planId ?? null
}
