import { describe, expect, it, vi, beforeEach } from 'vitest'

vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn() } }))
vi.mock('../../server/src/services/milestones.service.js', () => ({ achievementDefinitions: () => [] }))
vi.mock('../../server/src/services/competitions.service.js', () => ({ listClanCompetitions: vi.fn(async () => []) }))
vi.mock('../../server/src/services/bingo.service.js', () => ({ listClanBingo: vi.fn(async () => []) }))

const { pool } = await import('../../server/src/db.js')
const { getClanActivity, refreshClanActivity, clansNeedingActivity } = await import('../../server/src/services/clanActivity.service.js')

const kept = (minutesAgo, value = { feed: [{ kind: 'kept' }], records: [] }) => ({ rows: [{ value, computed_at: new Date(Date.now() - minutesAgo * 60_000).toISOString() }] })
// A clan with no members: the calculation is one members query, then the milestone/99 queries are skipped, so it is cheap to count.
const empty = { rows: [] }
let id = 1000
beforeEach(() => {
  pool.query.mockReset()
  id += 1
})

describe("a clan's kept Activity answer", () => {
  it('is read from the database when it is recent, without working anything out', async () => {
    pool.query.mockResolvedValueOnce(kept(5))
    const out = await getClanActivity({ id })
    expect(out.feed[0].kind).toBe('kept')
    expect(pool.query).toHaveBeenCalledTimes(1)
    expect(pool.query.mock.calls[0][0]).toMatch(/clan_activity_cache/)
  })

  it('is remembered for a minute, so a second look does not even ask the database', async () => {
    pool.query.mockResolvedValueOnce(kept(5))
    await getClanActivity({ id })
    await getClanActivity({ id })
    expect(pool.query).toHaveBeenCalledTimes(1)
  })

  it('is worked out on the spot, and kept, when there is none', async () => {
    pool.query.mockResolvedValueOnce(empty) // nothing kept
    pool.query.mockResolvedValueOnce(empty) // the clan's members
    pool.query.mockResolvedValue(empty) // the insert and anything else
    const out = await getClanActivity({ id })
    expect(out).toEqual({ feed: [], records: expect.any(Array) })
    expect(pool.query.mock.calls.some(([sql]) => /INSERT INTO clan_activity_cache/.test(sql))).toBe(true)
  })

  it('is worked out again when the kept copy is too old (the job is not running)', async () => {
    pool.query.mockResolvedValueOnce(kept(90))
    pool.query.mockResolvedValue(empty)
    const out = await getClanActivity({ id })
    expect(out.feed).toEqual([])
    expect(pool.query.mock.calls.some(([sql]) => /INSERT INTO clan_activity_cache/.test(sql))).toBe(true)
  })

  it('is worked out when the database cannot be read, rather than failing the page', async () => {
    pool.query.mockRejectedValueOnce(new Error('relation does not exist'))
    pool.query.mockResolvedValue(empty)
    await expect(getClanActivity({ id })).resolves.toEqual({ feed: [], records: expect.any(Array) })
  })

  it('refreshing twice at once is one calculation', async () => {
    pool.query.mockResolvedValue(empty)
    const [a, b] = await Promise.all([refreshClanActivity({ id }), refreshClanActivity({ id })])
    expect(a).toBe(b)
    expect(pool.query.mock.calls.filter(([sql]) => /FROM clan_members/.test(sql))).toHaveLength(1)
  })

  it('lists the clans that need a refresh, oldest first', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 7 }, { id: 3 }] })
    expect(await clansNeedingActivity(480_000)).toEqual([7, 3])
    expect(pool.query.mock.calls[0][1]).toEqual([480_000])
  })
})
