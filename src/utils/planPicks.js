// What someone chose to make a plan from (the quests, skills and items picked on the planner's start page), kept with the plan so the plan can say what it
// is for. It changes none of the plan's numbers: the goals do that.
import { itemGoalById } from '@/data/itemGoals'
import { getQuest } from '@/data/quests'
import { SKILL_NAMES } from '@/utils/osrsSkills'

const list = (value, known) => [...new Set(Array.isArray(value) ? value : [])].filter((x) => typeof x === 'string' && known(x)).slice(0, 30)

/** { quests: [slug], skills: [name], items: [id] } with only what exists, or null when that leaves nothing. */
export function cleanPicks(picks) {
  if (!picks || typeof picks !== 'object') return null
  const clean = { quests: list(picks.quests, (q) => !!getQuest(q)), skills: list(picks.skills, (s) => SKILL_NAMES.includes(s)), items: list(picks.items, (i) => !!itemGoalById(i)) }
  return clean.quests.length || clean.skills.length || clean.items.length ? clean : null
}

// In a plan's address: pq, ps and pi, each a list with dots between.
const PARAMS = { quests: 'pq', skills: 'ps', items: 'pi' }
export function addPickParams(params, picks) {
  const clean = cleanPicks(picks)
  if (clean) for (const [key, name] of Object.entries(PARAMS)) if (clean[key].length) params.set(name, clean[key].join('.'))
  return params
}
export const picksFromQuery = (query) => cleanPicks(Object.fromEntries(Object.entries(PARAMS).map(([key, name]) => [key, String(query?.[name] || '').split('.')])))
