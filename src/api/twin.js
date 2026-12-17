import { api, BASE_URL } from './client'

const withQuery = (other, kind) => {
  const params = new URLSearchParams()
  if (other) params.set('with', other)
  if (kind) params.set('kind', kind)
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

// A player's account twin (the server works it out; ?with=<name> asks for how they match one particular player).
export const twinApi = {
  get: (username, other, kind) => api.get(`/players/${encodeURIComponent(username)}/twin${withQuery(other, kind)}`),
  // shape: 'wide' (the detailed picture, the default), 'square' or 'story' (the simple ones for feeds and Stories).
  imageUrl: (username, other, { download = false, shape = '', kind = '', neutral = false } = {}) => {
    const params = new URLSearchParams()
    if (other) params.set('with', other)
    if (kind) params.set('kind', kind)
    if (shape && shape !== 'wide') params.set('shape', shape)
    // The picture is worded as the player's own find ('I found my twin') unless it is someone else's page.
    if (neutral) params.set('me', '0')
    if (download) params.set('download', '1')
    const qs = params.toString()
    return `${BASE_URL}/players/${encodeURIComponent(username)}/twin/image.png${qs ? `?${qs}` : ''}`
  },
}
