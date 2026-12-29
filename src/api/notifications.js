import { api } from './client'

export const notificationsApi = {
  // { items: [{ id, type, count, text, to }], unread, total }
  // `background`: asked by a tab that is not on screen, so the server does not count it as a visit.
  get: ({ background = false } = {}) => api.get(background ? '/notifications?background=1' : '/notifications'),
  // The stored inbox: [{ id, type, text, link, createdAt, read }], newest first.
  inbox: () => api.get('/inbox'),
  markRead: (ids) => api.post('/inbox/read', { ids }),
  markAllRead: () => api.post('/inbox/read', { all: true }),
  // The site owner opened a waiting profile claim: its "online now" pings are cleared.
  claimReviewed: (claimId) => api.post(`/notifications/claims/${claimId}/reviewed`),
  // Someone accepted a challenge link; lets the challenger's owner know. No account needed.
  challengeAccepted: (from, opponent) => api.post('/challenges/accepted', { from, opponent }),
}
