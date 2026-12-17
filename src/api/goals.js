import { api, BASE_URL } from './client'

const enc = encodeURIComponent

export const goalsApi = {
  // Public. { goals: [{ id, skill, type, target, title, pinned, fromPlan, percent, currentXp, targetXp, remainingXp, reached, reachedAt }],
  //   plan: { planId, name, updatedAt, percent, reached, count } | null (the plan that is the profile's goal),
  //   plans: every plan shown on the profile, the most active one (the one in the header) first: [{ planId, name, updatedAt, isGoal, inHeader, skills, count, percent, reached, hasPlan, showFull, allowUse, showUsage,
  //   origin, usage: { using, completed } | null, snapshot: { plan, summary } | null }]. Goals that come from the plan come first, in plan order.
  list: (username) => api.get(`/players/${enc(username)}/goals`),
  // Owner only. Each returns the same { goals, plan } as list.
  add: (username, goal) => api.post(`/players/${enc(username)}/goals`, goal),
  remove: (username, id) => api.post(`/players/${enc(username)}/goals/${id}/delete`),
  pin: (username, id, pinned) => api.post(`/players/${enc(username)}/goals/${id}/pin`, { pinned }),
  // Show a whole plan as the profile's goal ({ planId, name, goals: [{ skill, targetXp }] }), or take it off again.
  setPlan: (username, plan) => api.post(`/players/${enc(username)}/plan`, plan),
  clearPlan: (username) => api.post(`/players/${enc(username)}/plan/delete`),
  // Owner only: what visitors can do with one plan shown on the profile. Any of { showFull, allowUse, showUsage } (true or false); the others stay as they are.
  setPlanSettings: (username, planId, settings) => api.post(`/players/${enc(username)}/plans/${enc(planId)}/settings`, settings),
  // Owner only: take one plan off the profile.
  removePlan: (username, planId) => api.post(`/players/${enc(username)}/plans/${enc(planId)}/delete`),
  // The whole plan, for visitors the owner lets see or use it: { plan: { planId, name, updatedAt, plan, summary, origin, showFull, allowUse, showUsage, usage, creator } }.
  fullPlan: (username, planId) => api.get(`/players/${enc(username)}/plans/${enc(planId)}/full`),
  // Counts that this browser started ('use') or finished ('complete') its own plan from a plan on the profile. `vid` is the browser's id (for someone not signed in).
  planEvent: (username, planId, type, vid) => api.post(`/players/${enc(username)}/plans/${enc(planId)}/event`, { type, vid }),
  // The items the owner is going after: { show, goals: [{ id, addedAt, gotAt, startKc, kills }] }. Visitors get an empty list while it is off. Saving is owner only.
  itemGoals: (username) => api.get(`/players/${enc(username)}/item-goals`),
  setItemGoals: (username, body) => api.post(`/players/${enc(username)}/item-goals`, body),
  imageUrl: (username, id) => `${BASE_URL}/players/${enc(username)}/goals/${id}/image.png`,
  // The link people share: the server gives it a preview card, then the app opens the profile's Goals tab.
  shareUrl: (username, id) => `${window.location.origin}/player/${enc(username)}/goals/${id}`,
}
