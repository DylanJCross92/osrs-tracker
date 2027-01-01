import { api } from './client'

export const friendsApi = {
  // { me: { username, displayName, mode } | null, invited: { total, waiting, joined: [{ username, displayName, at, linked }] }, friends: [{ username, displayName, mode, overallLevel, weekGain }] }
  // `as` is the profile being used (an account can own several): the app's selected one.
  list: (as = '') => api.get(`/friends${as ? `?as=${encodeURIComponent(as)}` : ''}`),
  // You and your most active friends, skill by skill: { me, total, people: [{ username, displayName, mode, overallLevel, overallXp, weekGain, skills: { Mining: { level, xp, week } } }] }
  compare: (as = '') => api.get(`/friends/compare${as ? `?as=${encodeURIComponent(as)}` : ''}`),
  // Ends a friendship (follows are left alone). Answers with the new list.
  unlink: (username, as = '') => api.post('/friends/unlink', { username, as }),
  // Ask the owner of a profile to be friends. { status: 'sent' | 'accepted' | 'friends' | 'already_sent' | 'unclaimed', name, list }
  request: (username, as = '') => api.post('/friends/request', { username, as }),
  // Answer a request sent to you, or take back one you sent. Each answers with the new list.
  accept: (id, as = '') => api.post(`/friends/requests/${id}/accept`, { as }),
  decline: (id, as = '') => api.post(`/friends/requests/${id}/decline`, { as }),
  cancel: (id, as = '') => api.post(`/friends/requests/${id}/cancel`, { as }),
}
