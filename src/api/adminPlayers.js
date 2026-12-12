import { api } from './client'

export const adminPlayersApi = {
  // Site team only: every player, 50 to a page: { total, page, pageSize, players: [{ id, username, displayName, mode, hasBoth, level, xp, added,
  // checked, gained, owner, followers, oldNames }] }.
  list: ({ q = '', sort = 'newest', page = 1 } = {}) => api.get(`/admin/players?${new URLSearchParams({ ...(q && { q }), sort, page })}`),
  // What changing this player's name to `name` would do: { newName, from, to, leftOut, warnings, blockers }.
  preview: (id, name) => api.get(`/admin/players/${id}/merge?${new URLSearchParams({ name })}`),
  // Does it. `force` goes ahead despite the warnings. { username, merged }.
  merge: (id, name, force = false) => api.post(`/admin/players/${id}/merge`, { name, force }),
}
