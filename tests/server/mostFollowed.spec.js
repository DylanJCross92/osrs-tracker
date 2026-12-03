import { describe, it, expect, vi, beforeEach } from 'vitest'
import { pool } from '../../server/src/db.js'
import { mostFollowed } from '../../server/src/services/follows.service.js'

vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn() } }))

const row = { username: 'zezima', display_name: 'Zezima', badge: '', mode: 'hardcore', claimed: true, has_both: true, followers: 12, added: 3 }

describe('mostFollowed', () => {
  beforeEach(() => {
    pool.query.mockReset()
    pool.query.mockImplementation(async (sql) => (sql.includes('GROUP BY p.id') ? { rows: [row] } : { rows: [{ follows: 20, players: 6, accounts: 9 }] }))
  })

  it('gives the top 50 with their follower counts and the totals', async () => {
    const out = await mostFollowed(7)
    expect(out).toEqual({
      days: 7,
      totals: { follows: 20, players: 6, accounts: 9 },
      players: [{ username: 'zezima', displayName: 'Zezima', badge: '', mode: 'hardcore', hasBoth: true, claimed: true, followers: 12, added: 3 }],
    })
    const [sql, params] = pool.query.mock.calls[0]
    expect(sql).toContain('ORDER BY followers DESC')
    expect(sql).toContain('LIMIT 50')
    expect(params).toEqual([7])
  })

  it('keeps the number of days within what the page offers', async () => {
    expect((await mostFollowed('nonsense')).days).toBe(30)
    expect((await mostFollowed(1000)).days).toBe(90)
  })
})
