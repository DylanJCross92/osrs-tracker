import { api } from './client'

export const adminPlayersApi = {
  // Site team only: every player (`claimed`: only the claimed ones), 50 to a page: { total, page, pageSize, players: [{ id, username, displayName, mode, hasBoth, level, xp, added,
  // checked, gained, owner, followers, oldNames, unavailable: { days, since } | null }] }. `unavailable`: only those not found on the hiscores for days in a row.
  list: ({ q = '', sort = 'newest', page = 1, claimed = false, unavailable = false, queue = false } = {}) =>
    api.get(`/admin/players?${new URLSearchParams({ ...(q && { q }), sort, page, ...(claimed && { claimed: 1 }), ...(unavailable && { unavailable: 1 }), ...(queue && { queue: 1 }) })}`),
  // Site owner only: set a profile aside as "not found" (its new name could not be verified), into the review queue, and put it back. The list also says `queued`, how many are waiting.
  markNotFound: (id) => api.post(`/admin/players/${id}/not-found`, {}),
  unmarkNotFound: (id) => api.del(`/admin/players/${id}/not-found`),
  // What changing this player's name to `name` would do: { newName, from, to, leftOut, warnings, blockers }.
  preview: (id, name) => api.get(`/admin/players/${id}/merge?${new URLSearchParams({ name })}`),
  // Does it. `force` goes ahead despite the warnings. { username, merged }.
  merge: (id, name, force = false) => api.post(`/admin/players/${id}/merge`, { name, force }),
}
