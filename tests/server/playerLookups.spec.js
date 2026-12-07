import { describe, it, expect, vi, beforeEach } from 'vitest'
import { playersRouter } from '../../server/src/routes/players.routes.js'
import { getPlayersNamed } from '../../server/src/services/players.service.js'
import { searchPlayers } from '../../server/src/services/discover.service.js'
import { pool } from '../../server/src/db.js'

vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn(async () => ({ rows: [] })) } }))
vi.mock('../../server/src/services/players.service.js', async (original) => ({ ...(await original()), getPlayersNamed: vi.fn(async () => ({ players: [], renamed: {} })) }))

/** Runs a route's own handler (after the rate limit) and returns what it answered with. */
async function ask(path, query) {
  const route = playersRouter.stack.find((l) => l.route?.path === path).route
  const res = { json: vi.fn(), set: vi.fn() }
  await route.stack.at(-1).handle({ query }, res, (err) => { throw err })
  return res.json.mock.calls[0][0]
}

describe('looking up a few players', () => {
  beforeEach(() => vi.clearAllMocks())

  it('takes at most twenty names, and only ones that could be a player', async () => {
    const names = ['Zezima', ' Lynx Titan ', "'; drop table", 'far too long a name', ...Array.from({ length: 30 }, (_, i) => `p${i}`)]
    expect(await ask('/some', { names: names.join(',') })).toEqual({ players: [], renamed: {} })
    const [asked] = getPlayersNamed.mock.calls[0]
    expect(asked.slice(0, 3)).toEqual(['Zezima', 'Lynx Titan', 'p0'])
    expect(asked).toHaveLength(20)
  })

  it('matches a single letter against the start of a name, and only when asked to', async () => {
    expect(await searchPlayers('z')).toEqual([])
    expect(pool.query).not.toHaveBeenCalled()
    await searchPlayers('z', { short: true })
    expect(pool.query.mock.calls[0][1][0]).toBe('z%')
    await searchPlayers('ze', { short: true })
    expect(pool.query.mock.calls[1][1][0]).toBe('%ze%')
  })
})
