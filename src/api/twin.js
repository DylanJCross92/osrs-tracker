import { api, BASE_URL } from './client'

const withQuery = (other) => (other ? `?with=${encodeURIComponent(other)}` : '')

// A player's account twin (the server works it out; ?with=<name> asks for how they match one particular player).
export const twinApi = {
  get: (username, other) => api.get(`/players/${encodeURIComponent(username)}/twin${withQuery(other)}`),
  imageUrl: (username, other, download = false) => {
    const params = new URLSearchParams()
    if (other) params.set('with', other)
    if (download) params.set('download', '1')
    const qs = params.toString()
    return `${BASE_URL}/players/${encodeURIComponent(username)}/twin/image.png${qs ? `?${qs}` : ''}`
  },
}
