import { api, BASE_URL } from './client'

const path = (skill) => `/campfires/${encodeURIComponent(String(skill).toLowerCase())}`
const query = (params) => {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString()
  return qs ? `?${qs}` : ''
}

export const campfiresApi = {
  // { day, players, fires: [{ skill, xp, count, stage, warms }], mine: { skill: xp }, landed, yesterday, phrases, stages, updating }
  list: (me) => api.get(`/campfires${query({ me })}`),
  // The same figures for a glance from another page: unlike list(), it does not set everyone's XP updating.
  peek: (me) => api.get(`/campfires${query({ peek: 1, me })}`),
  // One fire: the figures above plus { campers, you, keeper, warmed, says }.
  fire: (skill, me) => api.get(`${path(skill)}${query({ me })}`),
  warm: (skill, on) => api.post(`${path(skill)}/warm`, { on }),
  say: (skill, phrase) => api.post(`${path(skill)}/say`, { phrase }),
  // The fires a player kept yesterday: { day, fires: [{ skill, gain }] }.
  kept: (name) => api.get(`/campfire-keepers/${encodeURIComponent(name)}`),
  cardUrl: (skill, player) => `${BASE_URL}${path(skill)}/card.png${query({ player })}`,
  // A finished day's picture, with the Firekeeper of `skill`'s fire, and the link to share with it (it unfurls into that picture).
  resultUrl: (day, skill) => `${BASE_URL}/campfires/results/${day}/card.png${query({ skill: String(skill || '').toLowerCase() })}`,
  winnerUrl: (day, skill) => `${window.location.origin}${path(skill)}${query({ winner: day, from: 'share' })}`,
  // The link people share: the server gives it the fire's picture as its preview, then the page opens on that fire.
  shareUrl: (skill, player) => `${window.location.origin}${path(skill)}${query({ player, from: 'share' })}`,
}
