import { api } from './client'

// The signed-in side of the RuneLite plugin: the sync key, and the characters it has sent (see server routes/runelite.routes.js).
export const runeliteApi = {
  status: () => api.get('/runelite'),
  createKey: () => api.post('/runelite/key'),
  deleteKey: () => api.del('/runelite/key'),
  deleteCharacter: (id) => api.del(`/runelite/characters/${id}`),
  // Where an attempt to claim a profile from inside the game stands: { status: 'none' | 'waiting' | 'armed' | 'verified' | 'failed', message }.
  claimStatus: (username) => api.get(`/players/${encodeURIComponent(username)}/claim/runelite`),
}
