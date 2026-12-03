import { describe, it, expect, vi, beforeEach } from 'vitest'
import { pool } from '../../server/src/db.js'
import { getFollowList } from '../../server/src/services/follows.service.js'

vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn() } }))

const row = { username: 'zezima', display_name: 'Zezima', badge: '', mode: 'main', claimed: true, has_both: false, overall_level: 2277 }
const shown = { username: 'zezima', displayName: 'Zezima', badge: '', mode: 'main', hasBoth: false, claimed: true, overallLevel: 2277 }

// `owner` is the account that claimed the profile being looked at, if any.
function answer({ owner = 7, count = { total: 3, unnamed: 2 } } = {}) {
  pool.query.mockImplementation(async (sql) => {
    if (sql.includes('SELECT c.user_id FROM profile_claims')) return { rows: owner ? [{ user_id: owner }] : [] }
    if (sql.includes('count(*)::int AS total')) return { rows: [count] }
    return { rows: [row] }
  })
}

describe('getFollowList', () => {
  beforeEach(() => {
    pool.query.mockReset()
  })

  it('lists followers as the players their accounts claimed, and only counts the rest', async () => {
    answer()
    expect(await getFollowList(5, 'followers')).toEqual({ total: 3, unnamed: 2, players: [shown] })
    const sql = pool.query.mock.calls.map((c) => c[0]).join('\n')
    expect(sql).toContain("c.status = 'verified'")
    expect(sql).not.toMatch(/email|FROM users/i)
  })

  it('lists the players the owner of a profile follows', async () => {
    answer({ count: { total: 1 } })
    expect(await getFollowList(5, 'following')).toEqual({ total: 1, unnamed: 0, players: [shown] })
    const list = pool.query.mock.calls.find((c) => c[0].includes('FROM follows f JOIN players p'))
    expect(list[1]).toEqual([7])
  })

  it('is empty for a profile nobody has claimed, which follows no one', async () => {
    answer({ owner: null })
    expect(await getFollowList(5, 'following')).toEqual({ total: 0, unnamed: 0, players: [] })
    expect(pool.query).toHaveBeenCalledTimes(1)
  })
})
