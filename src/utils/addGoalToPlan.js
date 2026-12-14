// Puts one skill goal into the Account Planner from a calculator or training page, and says which planner address to open. It adds to (or replaces that
// skill's goal in) the plan being worked on, so what was already there is kept.
import { listSavedPlans, savePlan } from '@/utils/plannerTools'
import { AUTO_FAST, GLOBAL_STRATEGY } from '@/utils/planner'
import { sameName } from '@/utils/sameName'

export const PLANNER_KEY = 'tickgains-planner-v1'

function readDraft() {
  try {
    return JSON.parse(localStorage.getItem(PLANNER_KEY) || '{}') || {}
  } catch {
    return {}
  }
}

/** goal: { skill, currentXp, targetXp, methodId, customXpPerHour, quests, allowedMethodIds, overrides }. username: the player loaded on the page. */
export function addGoalToPlan({ goal, hoursPerDay = 2, username = '' }) {
  const stored = readDraft()
  // A draft about someone else is not mixed with this player's stats: a new one is started for them.
  const state = username && stored.username && !sameName(stored.username, username) ? {} : stored
  const added = { quests: [], customXpPerHour: 0, ...goal }
  if (added.methodId === AUTO_FAST && (state.strategy || AUTO_FAST) === AUTO_FAST) added.methodId = GLOBAL_STRATEGY
  const goals = [...(Array.isArray(state.goals) ? state.goals.filter((g) => g.skill !== added.skill) : []), added]
  // A plan that is saved gets the goal added to it, and opens at its own address.
  const savedPlan = state.planId ? listSavedPlans().find((p) => p.id === state.planId) : null
  if (savedPlan && !(username && savedPlan.player?.rsn && !sameName(savedPlan.player.rsn, username))) {
    const kept = (savedPlan.goals || []).filter((g) => g.skill !== added.skill)
    if (savePlan({ ...savedPlan, goals: [...kept, added].slice(0, 24), updatedAt: new Date().toISOString() })) return `/planner/${savedPlan.id}`
  }
  const next = { ...state, planId: '', goals: goals.slice(0, 24), hoursPerDay: state.hoursPerDay || hoursPerDay, username: username || state.username || '' }
  try {
    localStorage.setItem(PLANNER_KEY, JSON.stringify(next))
  } catch {
    /* storage unavailable: the planner opens with whatever it already had */
  }
  return '/planner/new'
}
