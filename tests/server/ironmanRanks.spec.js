import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchHiscores } from '../../server/src/services/osrsHiscores.service.js'

// The same character on two tables: the levels and xp match, the ranks do not.
const feed = (rank) => ({ skills: [{ name: 'Overall', level: 2109, xp: 157_107_478, rank }, { name: 'Firemaking', level: 99, xp: 13_034_431, rank: rank + 5 }], activities: [] })
const answer = (body, status = 200) => ({ status, ok: status < 400, json: async () => body, headers: new Headers() })

afterEach(() => vi.unstubAllGlobals())

describe('ranks of an ironman', () => {
  it('come from the ironman table, not the normal one', async () => {
    const urls = []
    vi.stubGlobal('fetch', async (url) => {
      urls.push(String(url))
      return answer(String(url).includes('hiscore_oldschool_ironman') ? feed(14_000) : feed(364_145))
    })
    const stats = await fetchHiscores('Drip', 'main', 'ironman')
    expect(stats.overall.rank).toBe(14_000)
    expect(stats.overall.xp).toBe(157_107_478)
    expect(urls).toHaveLength(1)
    expect(urls[0]).toContain('hiscore_oldschool_ironman')
  })

  it('stay on the normal table for everyone else', async () => {
    vi.stubGlobal('fetch', async (url) => answer(String(url).includes('hiscore_oldschool/') ? feed(364_145) : feed(1)))
    expect((await fetchHiscores('Drip', 'main', null)).overall.rank).toBe(364_145)
  })

  it('fall back to the normal table when the character is no longer on the ironman one', async () => {
    vi.stubGlobal('fetch', async (url) => (String(url).includes('hiscore_oldschool_ironman') ? answer({}, 404) : answer(feed(364_145))))
    expect((await fetchHiscores('Drip', 'main', 'ironman')).overall.rank).toBe(364_145)
  })
})
