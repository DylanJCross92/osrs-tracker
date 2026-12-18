import { api } from './client'

export const playersApi = {
  // The site never reads the whole list: it is megabytes, and every page needs only a few names from it.
  // { character } for a name's Hardcore Worlds character ({ id, status, life, resets, rank, events }) or null when it has none.
  hardcore: (id) => api.get(`/players/${id}/hardcore`),
  // Adding and changing a player answer with just that player: { player }.
  add: (username) => api.post('/players?one=1', { username }),
  // One name's characters, { player, hardcore }, each a row of the list or null.
  named: (username) => api.get(`/players/named?name=${encodeURIComponent(username)}`),
  // Up to 20 names at once: { players }, the rows of every character found.
  some: (names) => api.get(`/players/some?names=${names.map(encodeURIComponent).join(',')}`),
  // { players }: the week's biggest gainers.
  topWeek: () => api.get('/players/top-week'),
  // [{ id, womImportStatus, womImportedCount }] for players whose history import a page is waiting on.
  importStatus: (ids) => api.get(`/players/import-status?ids=${ids.join(',')}`),
  snapshots: (id) => api.get(`/players/${id}/snapshots`),
  // One skill's climb to 99: { reachedAt, from, days, gained, bestDay, levels, points }.
  journey: (id, skill) => api.get(`/players/${id}/journey?skill=${encodeURIComponent(skill)}`),
  refresh: (id) => api.post(`/players/${id}/refresh?one=1`),
  checkWomHistory: (id) => api.post(`/players/${id}/check-wom-history?one=1`),
  profile: (id) => api.get(`/players/${id}/profile`),
  // { followers, following }: accounts following this profile, and players its owner follows.
  followCounts: (id) => api.get(`/players/${id}/follow-counts`),
  followList: (id, kind) => api.get(`/players/${id}/follows/${kind}`),
  activities: (id) => api.get(`/players/${id}/activities`),
  // One boss's count over the last 90 days: { points: [{ at, score }] }.
  activityHistory: (id, name) => api.get(`/players/${id}/activities/history?name=${encodeURIComponent(name)}`),
  cheer: (id, milestone) => api.post(`/players/${id}/cheer`, milestone),
  // A signed-in account has watched the celebration for this milestone (never shown to them again).
  celebrationSeen: (id, milestone) => api.post(`/players/${id}/celebration-seen`, milestone),
  // `both`: a name with a normal and a Hardcore Worlds character comes back as two rows (each with mode and hasBoth), so the person can pick.
  // `short`: also answer a single letter (names starting with it).
  search: (q, { both = false, short = false } = {}) => api.get(`/players/search?q=${encodeURIComponent(q)}${both ? '&both=1' : ''}${short ? '&short=1' : ''}`),
  // Everyone, for Discover and the leaderboard, without per-skill figures (the Hardcore Worlds board comes whole).
  // `withTop`: also the busiest skill's figures ({ topSkill: { skill, players } }), for a page that starts on it.
  discover: (world = 'main', { withTop = false } = {}) =>
    api.get(world === 'hardcore' ? '/discover?world=hardcore' : `/discover?slim=1${withTop ? '&top=1' : ''}`),
  // The top of Discover: its figures, faces and latest activity, then one player's rank card.
  discoverTop: () => api.get('/discover?part=top'),
  discoverCard: (name) => api.get(`/discover?part=card&name=${encodeURIComponent(name)}`),
  // Every recent 99, newest first: { nines }.
  discoverNines: () => api.get('/discover/nines'),
  // The standout years in review.
  discoverWrapped: () => api.get('/discover/wrapped'),
  // Just the live activity: { generatedAt, trackedTotal, activity, recentlyTracked }.
  discoverFeed: () => api.get('/discover?part=feed'),
  // Everyone in one skill: { skill, players: { id: [level, xp, gained in 24h, today, 7 days, 30 days] } }.
  discoverSkill: (skill) => api.get(`/discover?skill=${encodeURIComponent(skill)}`),
  // The leaderboard's bosses and clues: { activities: [{ name, players }] }, and one of them: { name, players: { id: score } }.
  activityBoards: () => api.get('/leaderboard/activities'),
  activityBoard: (name) => api.get(`/leaderboard/activities?name=${encodeURIComponent(name)}`),
}
