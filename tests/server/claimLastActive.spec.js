import { describe, it, expect, vi, beforeEach } from 'vitest'
import { pool } from '../../server/src/db.js'
import { getClaimState } from '../../server/src/services/claims.service.js'

vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn() } }))

const seen = new Date('2026-12-03T14:00:00Z')
const owner = (extra) => ({ id: 1, user_id: 7, last_seen_at: seen, provisional_until: null, ...extra })

describe('when a claimed profile was last on the site', () => {
  beforeEach(() => {
    pool.query.mockReset()
  })
  const state = async (row) => {
    pool.query.mockResolvedValue({ rows: row ? [row] : [] })
    return getClaimState({ id: 5 }, null)
  }

  it('is told to anyone looking at a claimed profile', async () => {
    expect((await state(owner())).lastActiveAt).toBe(seen.toISOString())
  })

  it('is left out when there is no owner, no recorded visit, or the claim is only temporary', async () => {
    expect(await state(null)).not.toHaveProperty('lastActiveAt')
    expect(await state(owner({ last_seen_at: null }))).not.toHaveProperty('lastActiveAt')
    expect(await state(owner({ provisional_until: new Date('2026-12-05T00:00:00Z') }))).not.toHaveProperty('lastActiveAt')
  })

  it('never carries the account itself', async () => {
    expect(JSON.stringify(await state(owner()))).not.toMatch(/user_id|userId|email@/)
  })
})
