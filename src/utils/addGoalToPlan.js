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

/**
 * Puts several skill goals into the Account Planner at once (the resolutions page does): each one adds to, or replaces that skill's goal in, the plan being
 * worked on, so what was already there is kept. Returns the planner address to open.
 */
export function addGoalsToPlan({ goals: incoming, hoursPerDay = 2, username = '' }) {
  const stored = readDraft()
  // A draft about someone else is not mixed with this player's stats: a new one is started for them.
  const state = username && stored.username && !sameName(stored.username, username) ? {} : stored
  const added = (incoming || []).map((goal) => {
    const g = { quests: [], customXpPerHour: 0, ...goal }
    if (g.methodId === AUTO_FAST && (state.strategy || AUTO_FAST) === AUTO_FAST) g.methodId = GLOBAL_STRATEGY
    return g
  })
  const skills = new Set(added.map((g) => g.skill))
  const goals = [...(Array.isArray(state.goals) ? state.goals.filter((g) => !skills.has(g.skill)) : []), ...added]
  // A plan that is saved gets the goals added to it, and opens at its own address.
  const savedPlan = state.planId ? listSavedPlans().find((p) => p.id === state.planId) : null
  if (savedPlan && !(username && savedPlan.player?.rsn && !sameName(savedPlan.player.rsn, username))) {
    const kept = (savedPlan.goals || []).filter((g) => !skills.has(g.skill))
    if (savePlan({ ...savedPlan, goals: [...kept, ...added].slice(0, 24), updatedAt: new Date().toISOString() })) return `/planner/${savedPlan.id}`
  }
  const next = { ...state, planId: '', goals: goals.slice(0, 24), hoursPerDay: state.hoursPerDay || hoursPerDay, username: username || state.username || '' }
  try {
    localStorage.setItem(PLANNER_KEY, JSON.stringify(next))
  } catch {
    /* storage unavailable: the planner opens with whatever it already had */
  }
  return '/planner/new'
}

/** goal: { skill, currentXp, targetXp, methodId, customXpPerHour, quests, allowedMethodIds, overrides }. username: the player loaded on the page. */
export const addGoalToPlan = ({ goal, hoursPerDay = 2, username = '' }) => addGoalsToPlan({ goals: [goal], hoursPerDay, username })
