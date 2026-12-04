import { api } from './client'

export const playersApi = {
  list: () => api.get('/players'),
  // Tracked Hardcore Worlds characters (the normal list never has them), same shape.
  hardcoreList: () => api.get('/players/hardcore'),
  // { character } for a name's Hardcore Worlds character ({ id, status, life, resets, rank, events }) or null when it has none.
  hardcore: (id) => api.get(`/players/${id}/hardcore`),
  // Adding and changing a player answer with just that player: { player }.
  add: (username) => api.post('/players?one=1', { username }),
  // One name's characters, { player, hardcore }, each a row of the list or null.
  named: (username) => api.get(`/players/named?name=${encodeURIComponent(username)}`),
  // [{ id, womImportStatus, womImportedCount }] for players whose history import a page is waiting on.
  importStatus: (ids) => api.get(`/players/import-status?ids=${ids.join(',')}`),
  snapshots: (id) => api.get(`/players/${id}/snapshots`),
  refresh: (id) => api.post(`/players/${id}/refresh?one=1`),
  checkWomHistory: (id) => api.post(`/players/${id}/check-wom-history?one=1`),
  profile: (id) => api.get(`/players/${id}/profile`),
  // { followers, following }: accounts following this profile, and players its owner follows.
  followCounts: (id) => api.get(`/players/${id}/follow-counts`),
  followList: (id, kind) => api.get(`/players/${id}/follows/${kind}`),
  activities: (id) => api.get(`/players/${id}/activities`),
  cheer: (id, milestone) => api.post(`/players/${id}/cheer`, milestone),
  // A signed-in account has watched the celebration for this milestone (never shown to them again).
  celebrationSeen: (id, milestone) => api.post(`/players/${id}/celebration-seen`, milestone),
  // `both`: a name with a normal and a Hardcore Worlds character comes back as two rows (each with mode and hasBoth), so the person can pick.
  search: (q, { both = false } = {}) => api.get(`/players/search?q=${encodeURIComponent(q)}${both ? '&both=1' : ''}`),
  // Everyone, for Discover and the leaderboard, without per-skill figures (the Hardcore Worlds board comes whole).
  discover: (world = 'main') => api.get(world === 'hardcore' ? '/discover?world=hardcore' : '/discover?slim=1'),
  // Just the live activity: { generatedAt, trackedTotal, activity, recentlyTracked }.
  discoverFeed: () => api.get('/discover?part=feed'),
  // Everyone in one skill: { skill, players: { id: [level, xp, gained in 24h, today, 7 days, 30 days] } }.
  discoverSkill: (skill) => api.get(`/discover?skill=${encodeURIComponent(skill)}`),
  // The leaderboard's bosses and clues: { activities: [{ name, players }] }, and one of them: { name, players: { id: score } }.
  activityBoards: () => api.get('/leaderboard/activities'),
  activityBoard: (name) => api.get(`/leaderboard/activities?name=${encodeURIComponent(name)}`),
  syncAll: () => api.post('/players/sync-all'),
}
