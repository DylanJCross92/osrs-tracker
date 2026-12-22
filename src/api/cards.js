import { api, BASE_URL } from './client'

// ?skill= / ?period=, Overall and weekly are the defaults, so they stay out of the URL.
// ?mode=hardcore picks a name's Hardcore Worlds character.
function cardQuery(skill, period, mode) {
  const params = new URLSearchParams()
  if (skill && skill !== 'Overall') params.set('skill', skill)
  if (period && period !== 'week') params.set('period', period)
  if (mode === 'hardcore') params.set('mode', 'hardcore')
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

// Raise this when the Wrapped pictures are redrawn. Browsers keep a picture by its address for a while, so a new look needs a new one.
const WRAPPED_LOOK = '4'

function wrappedQuery(year, mode, { slide, download, shape, look, tag } = {}) {
  const params = new URLSearchParams()
  if (year) params.set('year', String(year))
  if (slide) params.set('slide', slide)
  if (shape) params.set('shape', shape)
  if (mode === 'hardcore') params.set('mode', 'hardcore')
  if (download) params.set('download', '1')
  if (look) params.set('v', look)
  // Which button a shared link came from: the visitor log counts a link's utm_source, so it says which way of sharing brings people in.
  if (tag) params.set('utm_source', tag)
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

export const cardsApi = {
  getWeeklyData: (username, skill, period, mode) =>
    api.get(`/players/${encodeURIComponent(username)}/card/weekly/data${cardQuery(skill, period, mode)}`),
  freezeWeekly: (username, skill, period, mode) =>
    api.post(`/players/${encodeURIComponent(username)}/card/weekly/freeze${mode === 'hardcore' ? '?mode=hardcore' : ''}`, { skill: skill || 'Overall', period: period || 'week' }),
  getFrozen: (slug) => api.get(`/cards/${encodeURIComponent(slug)}`),
  weeklyImageUrl: (username, skill, period, mode) =>
    `${BASE_URL}/players/${encodeURIComponent(username)}/card/weekly/image.png${cardQuery(skill, period, mode)}`,
  // `hardcore` asks for the name's Hardcore Worlds character instead of the normal one.
  level99ImageUrl: (username, skill, preview = false, hardcore = false) => `${BASE_URL}/players/${encodeURIComponent(username)}/card/level99/image.png?skill=${encodeURIComponent(skill)}${preview ? '&preview=1' : ''}${hardcore ? '&world=hardcore' : ''}`,
  // The link people share: the server gives it the congratulations card, then the app opens the profile.
  level99ShareUrl: (username, skill, hardcore = false) => `${window.location.origin}/player/${encodeURIComponent(username)}/level-99/${encodeURIComponent(skill)}${hardcore ? '?world=hardcore' : ''}`,
  // The same for the other big milestones, named by their short name ("200m-mining", "total-level-2000"; see utils/milestoneShare.js).
  milestoneImageUrl: (username, key, preview = false, hardcore = false) => `${BASE_URL}/players/${encodeURIComponent(username)}/card/milestone/image.png?key=${encodeURIComponent(key)}${preview ? '&preview=1' : ''}${hardcore ? '&world=hardcore' : ''}`,
  milestoneShareUrl: (username, key, hardcore = false) => `${window.location.origin}/player/${encodeURIComponent(username)}/milestone/${encodeURIComponent(key)}${hardcore ? '?world=hardcore' : ''}`,
  // The year in review (Wrapped): { year, from, to, fullYear, complete, totalXp, activeDays, skills, bestDay, streak, months, ninetyNines, persona, slides, ... }.
  // A 404 when there is not enough of the year to look back on yet. `slide` is summary (link preview size) or xp, skill, day, streak, levels, persona (portrait).
  getWrapped: (username, year, mode) => api.get(`/players/${encodeURIComponent(username)}/wrapped${wrappedQuery(year, mode)}`),
  // `shape`: 'story' draws the slide 9:16, for phone Stories.
  wrappedImageUrl: (username, slide, year, mode, download = false, shape = '') => `${BASE_URL}/players/${encodeURIComponent(username)}/wrapped/image.png${wrappedQuery(year, mode, { slide, download, shape, look: WRAPPED_LOOK })}`,
  // The link people share: the server gives it the summary card as its preview, then the app opens the story.
  wrappedShareUrl: (username, year, mode, tag = '') => `${window.location.origin}/player/${encodeURIComponent(username)}/wrapped${wrappedQuery(year, mode, { tag })}`,
  cardQuery,
  frozenImageUrl: (slug) => `${BASE_URL}/cards/${encodeURIComponent(slug)}/image.png`,
}
