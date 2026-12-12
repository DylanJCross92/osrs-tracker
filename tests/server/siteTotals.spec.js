import { beforeEach, describe, expect, it, vi } from 'vitest'
import { pool } from '../../server/src/db.js'
import { forgetSiteTotals, siteTotals } from '../../server/src/services/siteTotals.service.js'

vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn() } }))
const row = { since: '2026-11-01T00:00:00Z', xp: '1234567', levels: '89', players: '7' }

describe('XP and levels tracked since the start', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    forgetSiteTotals()
    pool.query.mockResolvedValue({ rows: [row] })
  })

  it('answers with numbers, and counts from the first reading TickGains took, not imported history', async () => {
    expect(await siteTotals()).toEqual({ since: row.since, xp: 1234567, levels: 89, players: 7 })
    expect(pool.query.mock.calls[0][0]).toMatch(/captured_at >= p\.created_at/)
  })

  it('keeps the answer for ten minutes, shared by everyone asking', async () => {
    await Promise.all([siteTotals(1000), siteTotals(2000)])
    await siteTotals(1000 + 9 * 60_000)
    expect(pool.query).toHaveBeenCalledTimes(1)
    await siteTotals(1000 + 11 * 60_000)
    expect(pool.query).toHaveBeenCalledTimes(2)
  })

  it('does not keep a failure', async () => {
    pool.query.mockRejectedValueOnce(new Error('down'))
    await expect(siteTotals()).rejects.toThrow('down')
    await expect(siteTotals()).resolves.toMatchObject({ xp: 1234567 })
  })
})
