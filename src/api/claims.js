import { api } from './client'

const enc = encodeURIComponent

export const claimsApi = {
  // { claimed, mine: 'none' | 'pending' | 'owner' | 'taken', contact, canPing, code?, expiresAt?, onlineFrom?, onlineUntil?, pingWaitMinutes? }
  get: (username) => api.get(`/players/${enc(username)}/claim`),
  // `window` is optional: { onlineFrom, onlineUntil } as ISO strings, when the claimant will be in game.
  // `ping: true` also tells the owner you are online now.
  start: (username, window, { ping = false } = {}) => api.post(`/players/${enc(username)}/claim`, { ...(window || {}), ...(ping ? { ping: true } : {}) }),
  // Can the signed-in visitor rename this profile (they own it)? { canRename, waitDays }
  renameState: (username) => api.get(`/players/${enc(username)}/rename`),
  // Rename an owned profile after an in-game name change: { username, displayName }. The old name keeps leading to it.
  rename: (username, name) => api.post(`/players/${enc(username)}/rename`, { name }),
  // Save (or, with null, clear) the window.
  online: (username, window) => api.post(`/players/${enc(username)}/claim/online`, window || {}),
  // "I'm online now": pings the owner in the app and on Discord.
  ping: (username) => api.post(`/players/${enc(username)}/claim/ping`),
  // The conversation with the owner about your claim: { open, messages: [{ id, fromOwner, body, createdAt, read }], contact }.
  messages: (username) => api.get(`/players/${enc(username)}/claim/messages`),
  sendMessage: (username, body) => api.post(`/players/${enc(username)}/claim/messages`, { body }),
  cancel: (username) => api.post(`/players/${enc(username)}/claim/cancel`),
  mine: () => api.get('/claims/mine'),
  // Site owner only.
  admin: {
    overview: () => api.get('/admin/claims'),
    lookup: (code) => api.post('/admin/claims/lookup', { code }),
    approve: (code) => api.post('/admin/claims/approve', { code }),
    // Lets the claimant in for now (or, if already let in, gives them more days) before their code has been checked.
    messages: (id) => api.get(`/admin/claims/${id}/messages`),
    sendMessage: (id, body) => api.post(`/admin/claims/${id}/messages`, { body }),
    grant: (id) => api.post(`/admin/claims/${id}/grant`),
    reject: (id) => api.post(`/admin/claims/${id}/reject`),
    revoke: (id) => api.post(`/admin/claims/${id}/revoke`),
  },
}
